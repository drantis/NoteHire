import "server-only";
import { adminClient, appUrl } from "./server-supabase";
import { summarize, SummaryData } from "./pipeline";
import { decrypt } from "./crypto";
import { getIntegration } from "./integrations";

export type NoteSource = "upload" | "mic" | "tab" | "zoom" | "teams" | "slack";

/**
 * Create a note in `processing` state. Returns null when this exact recording was already
 * imported (webhooks retry, people double-click).
 */
export async function createNote(args: {
  userId: string;
  source: NoteSource;
  title: string;
  sourceRef?: string;
}): Promise<string | null> {
  const { data, error } = await adminClient()
    .from("notes")
    .insert({
      user_id: args.userId,
      source: args.source,
      title: args.title.slice(0, 200) || "Untitled interview",
      source_ref: args.sourceRef ?? null,
      status: "processing",
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return null; // unique (user_id, source_ref)
    throw new Error(error.message);
  }
  return data.id as string;
}

/** Run transcription + summary for a note, store the result, and ping Slack. Never throws. */
export async function runNote(
  noteId: string,
  userId: string,
  getTranscript: () => Promise<string>,
  opts: { skipSlack?: boolean } = {}
): Promise<{ title: string; summary: SummaryData } | null> {
  const db = adminClient();
  try {
    const transcript = (await getTranscript()).trim();
    if (!transcript) throw new Error("No speech detected in this recording");
    await db.from("notes").update({ transcript }).eq("id", noteId);

    const summary = await summarize(transcript);
    const { data } = await db
      .from("notes")
      .update({ summary, status: "done" })
      .eq("id", noteId)
      .select("title")
      .single();

    const title = (data?.title as string) ?? "Interview";
    if (!opts.skipSlack) await postToSlack(userId, noteId, title, summary).catch(() => {});
    return { title, summary };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Processing failed";
    console.error("runNote failed", noteId, message);
    await db
      .from("notes")
      .update({ status: "error", error: message.slice(0, 500) })
      .eq("id", noteId);
    return null;
  }
}

export function summaryBlocks(
  title: string,
  s: SummaryData,
  noteUrl: string
): { text: string; blocks: unknown[] } {
  const list = (items: string[]) => items.map((i) => `• ${i}`).join("\n") || "None";
  return {
    text: `NoteHire summary: ${title}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: title.slice(0, 150) } },
      { type: "section", text: { type: "mrkdwn", text: s.candidateSummary } },
      { type: "section", text: { type: "mrkdwn", text: `*Strengths*\n${list(s.keyStrengths)}` } },
      { type: "section", text: { type: "mrkdwn", text: `*Concerns*\n${list(s.areasOfConcern)}` } },
      { type: "section", text: { type: "mrkdwn", text: `*Next steps*\n${list(s.nextSteps)}` } },
      {
        type: "context",
        elements: [{ type: "mrkdwn", text: `<${noteUrl}|Open full transcript in NoteHire>` }],
      },
    ],
  };
}

/** Post a finished summary to the channel the user picked when they installed the Slack app. */
async function postToSlack(userId: string, noteId: string, title: string, s: SummaryData) {
  const slack = await getIntegration(userId, "slack");
  if (!slack?.meta?.webhook_enc) return;
  const url = decrypt(slack.meta.webhook_enc);
  const body = summaryBlocks(title, s, `${appUrl()}/app/notes/${noteId}`);
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
