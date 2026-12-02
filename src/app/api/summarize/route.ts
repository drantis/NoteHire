import { NextRequest, NextResponse } from "next/server";
import { summarize } from "@/lib/pipeline";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const { transcript } = (await request.json()) as { transcript?: string };
    if (!transcript || typeof transcript !== "string") {
      return NextResponse.json({ error: "No transcript provided" }, { status: 400 });
    }
    // Public demo endpoint. Cap the input so it can't be used as a free general-purpose LLM.
    const summary = await summarize(transcript.slice(0, 60_000));
    return NextResponse.json({ summary });
  } catch (error) {
    console.error("Summary error:", error);
    return NextResponse.json({ error: "Summary generation failed" }, { status: 500 });
  }
}
