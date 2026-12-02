import { NextRequest, NextResponse, after } from "next/server";
import { adminClient, getUser } from "@/lib/server-supabase";
import { createNote, runNote, NoteSource } from "@/lib/notes";
import { transcribeUrl } from "@/lib/pipeline";

export const maxDuration = 300;

const BROWSER_SOURCES: NoteSource[] = ["upload", "mic", "tab"];

/** Step 2 of the large-file flow: a recording is in Storage, turn it into a note. */
export async function POST(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    path?: string;
    title?: string;
    source?: NoteSource;
  };
  const source = body.source ?? "upload";
  if (!BROWSER_SOURCES.includes(source)) {
    return NextResponse.json({ error: "Unknown source" }, { status: 400 });
  }
  // The path must live under this user's folder. Otherwise one user could transcribe another's file.
  if (!body.path || !body.path.startsWith(`${user.id}/`) || body.path.includes("..")) {
    return NextResponse.json({ error: "Invalid recording path" }, { status: 400 });
  }
  const path = body.path;
  const db = adminClient();

  const { data: signed, error } = await db.storage.from("recordings").createSignedUrl(path, 3600);
  if (error || !signed) {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }

  const noteId = await createNote({
    userId: user.id,
    source,
    title: body.title?.trim() || `Interview ${new Date().toLocaleDateString("en-CA")}`,
  });
  if (!noteId) return NextResponse.json({ error: "Duplicate" }, { status: 409 });

  after(async () => {
    await runNote(noteId, user.id, () => transcribeUrl(signed.signedUrl));
    // Raw audio is deleted as soon as it has been transcribed.
    await db.storage.from("recordings").remove([path]).catch(() => {});
  });

  return NextResponse.json({ id: noteId });
}
