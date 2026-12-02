import { NextRequest, NextResponse, after } from "next/server";
import { hmacHex, safeEqual, decrypt } from "@/lib/crypto";
import { appUrl } from "@/lib/server-supabase";
import { findByExternalId } from "@/lib/integrations";
import { createNote, runNote, summaryBlocks } from "@/lib/notes";
import { transcribeAuthedDownload } from "@/lib/pipeline";

export const maxDuration = 300;

interface SlackFile {
  id: string;
  name: string;
  title?: string;
  mimetype: string;
  url_private_download?: string;
  size?: number;
}

/**
 * Slack Events API. Drop an audio or video file into any channel the NoteHire bot is in and
 * it replies there with the summary.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret) return NextResponse.json({ error: "Slack not configured" }, { status: 501 });

  const raw = await req.text();
  const ts = req.headers.get("x-slack-request-timestamp") ?? "";
  const sig = req.headers.get("x-slack-signature") ?? "";
  const expected = `v0=${hmacHex(secret, `v0:${ts}:${raw}`)}`;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 5 * 60 || !safeEqual(sig, expected)) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  const body = JSON.parse(raw) as {
    type: string;
    challenge?: string;
    team_id?: string;
    event?: { type: string; file_id?: string; channel_id?: string };
  };

  if (body.type === "url_verification") {
    return NextResponse.json({ challenge: body.challenge });
  }

  // Slack retries slow responses. The unique source_ref already guards against duplicates,
  // but there is no reason to do any work twice.
  if (req.headers.get("x-slack-retry-num")) return NextResponse.json({ ok: true });

  if (body.type !== "event_callback" || body.event?.type !== "file_shared") {
    return NextResponse.json({ ok: true });
  }

  const { file_id: fileId, channel_id: channel } = body.event;
  if (!fileId || !channel || !body.team_id) return NextResponse.json({ ok: true });

  const row = await findByExternalId("slack", body.team_id);
  if (!row) return NextResponse.json({ ok: true });

  after(async () => {
    const botToken = decrypt(row.access_token_enc);
    const info = (await (
      await fetch(`https://slack.com/api/files.info?file=${fileId}`, {
        headers: { Authorization: `Bearer ${botToken}` },
      })
    ).json()) as { ok: boolean; file?: SlackFile };

    const file = info.file;
    if (!info.ok || !file?.url_private_download) return;
    if (!/^(audio|video)\//.test(file.mimetype)) return; // ignore PDFs, images, etc.

    const title = (file.title || file.name || "Slack recording").replace(/\.[a-z0-9]+$/i, "");
    const noteId = await createNote({
      userId: row.user_id,
      source: "slack",
      title,
      sourceRef: `slack:${file.id}`,
    });
    if (!noteId) return;

    const result = await runNote(
      noteId,
      row.user_id,
      () =>
        transcribeAuthedDownload(file.url_private_download!, {
          Authorization: `Bearer ${botToken}`,
        }),
      { skipSlack: true } // the reply below goes to the channel the file came from
    );

    const message = result
      ? summaryBlocks(result.title, result.summary, `${appUrl()}/app/notes/${noteId}`)
      : { text: "NoteHire could not process that recording. Check it in the app.", blocks: undefined };

    await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: { Authorization: `Bearer ${botToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ channel, ...message }),
    });
  });

  return NextResponse.json({ ok: true });
}
