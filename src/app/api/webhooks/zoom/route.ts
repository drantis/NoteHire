import { NextRequest, NextResponse, after } from "next/server";
import { hmacHex, safeEqual } from "@/lib/crypto";
import { adminClient } from "@/lib/server-supabase";
import { findByExternalId, pickZoomFile } from "@/lib/integrations";
import { createNote, runNote } from "@/lib/notes";
import { transcribeAuthedDownload } from "@/lib/pipeline";

export const maxDuration = 300;

interface ZoomRecordingFile {
  file_type: string;
  recording_type?: string;
  status?: string;
  download_url: string;
}

interface ZoomEvent {
  event: string;
  download_token?: string;
  payload: {
    plainToken?: string;
    user_id?: string;
    object?: {
      uuid: string;
      host_id: string;
      topic: string;
      recording_files?: ZoomRecordingFile[];
    };
  };
}

/**
 * Zoom Events: recording.completed -> auto-import the meeting.
 * Zoom needs a 200 in about 3 seconds, so the heavy work runs after the response.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.ZOOM_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Zoom webhook not configured" }, { status: 501 });

  const raw = await req.text();
  let evt: ZoomEvent;
  try {
    evt = JSON.parse(raw) as ZoomEvent;
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }

  // Zoom's one-time endpoint check. It is signed differently from normal events.
  if (evt.event === "endpoint.url_validation" && evt.payload.plainToken) {
    return NextResponse.json({
      plainToken: evt.payload.plainToken,
      encryptedToken: hmacHex(secret, evt.payload.plainToken),
    });
  }

  const ts = req.headers.get("x-zm-request-timestamp") ?? "";
  const sig = req.headers.get("x-zm-signature") ?? "";
  const expected = `v0=${hmacHex(secret, `v0:${ts}:${raw}`)}`;
  const fresh = Math.abs(Date.now() / 1000 - Number(ts)) < 5 * 60;
  if (!fresh || !safeEqual(sig, expected)) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  if (evt.event === "app_deauthorized" && evt.payload.user_id) {
    await adminClient()
      .from("integrations")
      .delete()
      .eq("provider", "zoom")
      .eq("external_id", evt.payload.user_id);
    return NextResponse.json({ ok: true });
  }

  if (evt.event !== "recording.completed" || !evt.payload.object) {
    return NextResponse.json({ ok: true, ignored: evt.event });
  }

  const obj = evt.payload.object;
  const row = await findByExternalId("zoom", obj.host_id);
  const file = pickZoomFile(obj.recording_files ?? []);
  if (!row || !file) return NextResponse.json({ ok: true, ignored: "no matching account or file" });

  const noteId = await createNote({
    userId: row.user_id,
    source: "zoom",
    title: obj.topic,
    sourceRef: `zoom:${obj.uuid}`,
  });
  if (!noteId) return NextResponse.json({ ok: true, duplicate: true });

  const token = evt.download_token;
  after(() =>
    runNote(noteId, row.user_id, () =>
      transcribeAuthedDownload(file.download_url, token ? { Authorization: `Bearer ${token}` } : {})
    )
  );
  return NextResponse.json({ ok: true });
}
