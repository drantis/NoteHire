import { NextRequest, NextResponse } from "next/server";
import { transcribeBuffer } from "@/lib/pipeline";

export const maxDuration = 60;

// Public demo endpoint. Vercel caps request bodies at 4.5MB. Signed-in users upload to
// Storage instead (see /api/notes/upload-url) and have no size limit here.
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio");

    if (!(audioFile instanceof File)) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    const transcript = await transcribeBuffer(
      await audioFile.arrayBuffer(),
      audioFile.type || "application/octet-stream"
    );
    return NextResponse.json({ transcript });
  } catch (error) {
    console.error("Transcription error:", error);
    return NextResponse.json({ error: "Transcription failed" }, { status: 500 });
  }
}
