import "server-only";

export interface SummaryData {
  candidateSummary: string;
  keyStrengths: string[];
  areasOfConcern: string[];
  nextSteps: string[];
}

const DEEPGRAM_URL =
  "https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&punctuate=true&diarize=true&utterances=true&mip_opt_out=true";

interface DeepgramUtterance {
  speaker?: number;
  transcript: string;
}

interface DeepgramResponse {
  results?: {
    utterances?: DeepgramUtterance[];
    channels?: { alternatives?: { transcript?: string }[] }[];
  };
}

function deepgramKey(): string {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) throw new Error("DEEPGRAM_API_KEY is not configured");
  return key;
}

/** Turn a Deepgram response into "Speaker 1: ..." lines, falling back to plain text. */
function formatTranscript(data: DeepgramResponse): string {
  const utterances = data.results?.utterances;
  if (utterances && utterances.length > 0) {
    const speakers = new Set(utterances.map((u) => u.speaker ?? 0));
    if (speakers.size > 1) {
      return utterances
        .map((u) => `Speaker ${(u.speaker ?? 0) + 1}: ${u.transcript}`)
        .join("\n\n");
    }
  }
  return data.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "";
}

/** Transcribe raw audio/video bytes. */
export async function transcribeBuffer(
  body: ArrayBuffer | Uint8Array,
  contentType: string
): Promise<string> {
  const res = await fetch(DEEPGRAM_URL, {
    method: "POST",
    headers: {
      Authorization: `Token ${deepgramKey()}`,
      "Content-Type": contentType || "application/octet-stream",
    },
    body: body as BodyInit,
  });
  if (!res.ok) {
    throw new Error(`Deepgram ${res.status}: ${await res.text()}`);
  }
  return formatTranscript((await res.json()) as DeepgramResponse);
}

/**
 * Transcribe a URL Deepgram can fetch itself. Use for pre-authenticated links
 * (Supabase signed URLs, OneDrive download URLs). Nothing is buffered here, so
 * hour-long video recordings are fine.
 */
export async function transcribeUrl(url: string): Promise<string> {
  const res = await fetch(DEEPGRAM_URL, {
    method: "POST",
    headers: {
      Authorization: `Token ${deepgramKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    throw new Error(`Deepgram ${res.status}: ${await res.text()}`);
  }
  return formatTranscript((await res.json()) as DeepgramResponse);
}

/** Download something that needs headers or tokens, then transcribe the bytes. */
export async function transcribeAuthedDownload(
  url: string,
  headers: Record<string, string> = {}
): Promise<string> {
  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const buf = await res.arrayBuffer();
  return transcribeBuffer(buf, res.headers.get("content-type") ?? "");
}

const FALLBACK_SUMMARY: SummaryData = {
  candidateSummary: "Unable to generate summary",
  keyStrengths: ["Error processing response"],
  areasOfConcern: ["None identified"],
  nextSteps: ["Retry transcription"],
};

export async function summarize(transcript: string): Promise<SummaryData> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not configured");

  const prompt = `You are an expert recruiter assistant. Analyze this interview transcript and return a JSON object with the following structure:

{
  "candidateSummary": "2-3 sentences about the candidate's background and fit",
  "keyStrengths": ["strength 1", "strength 2", "strength 3", "strength 4"],
  "areasOfConcern": ["concern 1", "concern 2"] or ["None identified"],
  "nextSteps": ["action item 1", "action item 2"]
}

The transcript may label speakers (Speaker 1, Speaker 2). The recruiter is usually the one asking the questions. Only use facts that appear in the transcript. Keep it concise and actionable. Return ONLY valid JSON.

Transcript:
${transcript}`;

  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);

  const data = await res.json();
  const raw: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  try {
    const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : cleaned) as Partial<SummaryData>;
    return {
      candidateSummary: parsed.candidateSummary ?? FALLBACK_SUMMARY.candidateSummary,
      keyStrengths: parsed.keyStrengths ?? [],
      areasOfConcern: parsed.areasOfConcern ?? ["None identified"],
      nextSteps: parsed.nextSteps ?? [],
    };
  } catch {
    return FALLBACK_SUMMARY;
  }
}
