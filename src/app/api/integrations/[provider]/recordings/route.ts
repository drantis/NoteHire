import { NextRequest, NextResponse, after } from "next/server";
import { getUser } from "@/lib/server-supabase";
import {
  getAccessToken,
  getIntegration,
  isProvider,
  listTeamsRecordings,
  listZoomRecordings,
  teamsDownloadUrl,
  RemoteRecording,
} from "@/lib/integrations";
import { createNote, runNote } from "@/lib/notes";
import { transcribeAuthedDownload, transcribeUrl } from "@/lib/pipeline";

export const maxDuration = 300;

async function authed(req: NextRequest, providerParam: string) {
  if (providerParam !== "zoom" && providerParam !== "teams") {
    return { error: NextResponse.json({ error: "Provider has no recordings" }, { status: 404 }) };
  }
  const user = await getUser(req);
  if (!user) return { error: NextResponse.json({ error: "Sign in first" }, { status: 401 }) };
  const row = await getIntegration(user.id, providerParam);
  if (!row) return { error: NextResponse.json({ error: "Not connected" }, { status: 409 }) };
  return { user, row, provider: providerParam as "zoom" | "teams" };
}

/** Recent Zoom cloud recordings or Teams OneDrive recordings the user can import. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: p } = await params;
  if (!isProvider(p)) return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  const a = await authed(req, p);
  if (a.error) return a.error;

  try {
    const recordings: RemoteRecording[] =
      a.provider === "zoom" ? await listZoomRecordings(a.row) : await listTeamsRecordings(a.row);
    // `ref` stays server-side. The client only sends back the id.
    return NextResponse.json({
      recordings: recordings.map((r) => ({
        id: r.id,
        title: r.title,
        startedAt: r.startedAt,
        sizeBytes: r.sizeBytes,
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not list recordings" },
      { status: 502 }
    );
  }
}

/** Import one recording by id. The server re-lists to find it, so clients can't point us at arbitrary URLs. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: p } = await params;
  if (!isProvider(p)) return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  const a = await authed(req, p);
  if (a.error) return a.error;

  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id) return NextResponse.json({ error: "Missing recording id" }, { status: 400 });

  let rec: RemoteRecording | undefined;
  try {
    const all =
      a.provider === "zoom" ? await listZoomRecordings(a.row) : await listTeamsRecordings(a.row);
    rec = all.find((r) => r.id === id);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not reach provider" },
      { status: 502 }
    );
  }
  if (!rec) return NextResponse.json({ error: "Recording not found" }, { status: 404 });

  const noteId = await createNote({
    userId: a.user.id,
    source: a.provider,
    title: rec.title,
    sourceRef: `${a.provider}:${rec.id}`,
  });
  if (!noteId) return NextResponse.json({ error: "Already imported" }, { status: 409 });

  const found = rec;
  after(() =>
    runNote(noteId, a.user.id, async () => {
      if (a.provider === "teams") {
        return transcribeUrl(await teamsDownloadUrl(a.row, found.id));
      }
      const token = await getAccessToken(a.row);
      return transcribeAuthedDownload(found.ref, { Authorization: `Bearer ${token}` });
    })
  );
  return NextResponse.json({ id: noteId });
}
