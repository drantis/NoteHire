import { NextRequest, NextResponse } from "next/server";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

export async function POST(request: NextRequest) {
  try {
    if (!GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Gemini API key not configured" },
        { status: 500 }
      );
    }

    const { transcript } = await request.json();

    if (!transcript) {
      return NextResponse.json(
        { error: "No transcript provided" },
        { status: 400 }
      );
    }

    const prompt = `You are an expert recruiter assistant. Analyze this interview transcript and return a JSON object with the following structure:

{
  "candidateSummary": "2-3 sentences about the candidate's background and fit",
  "keyStrengths": ["strength 1", "strength 2", "strength 3", "strength 4"],
  "areasOfConcern": ["concern 1", "concern 2"] or ["None identified"],
  "nextSteps": ["action item 1", "action item 2"]
}

Keep it concise and actionable. Return ONLY valid JSON, no markdown or extra text.

Transcript:
${transcript}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API error:", errorText);
      return NextResponse.json(
        { error: "Summary generation failed" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

    console.log("Raw Gemini response length:", rawText.length);
    console.log("Raw Gemini response:", rawText);

    let summary;
    try {
      const cleanedText = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        summary = JSON.parse(jsonMatch[0]);
      } else {
        summary = JSON.parse(cleanedText);
      }
    } catch (parseError) {
      console.error("Failed to parse Gemini JSON. Error:", parseError);
      console.error("Raw text was:", rawText);
      summary = {
        candidateSummary: "Unable to generate summary",
        keyStrengths: ["Error processing response"],
        areasOfConcern: ["None identified"],
        nextSteps: ["Retry transcription"],
      };
    }

    return NextResponse.json({ summary });
  } catch (error) {
    console.error("Summary error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
