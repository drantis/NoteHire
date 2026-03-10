"use client";

import { useState } from "react";
import Link from "next/link";

interface SummaryData {
  candidateSummary: string;
  keyStrengths: string[];
  areasOfConcern: string[];
  nextSteps: string[];
}

export default function DemoPage() {
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoSubmitted, setDemoSubmitted] = useState(false);

  const MAX_FILE_SIZE_MB = 4.5;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      const sizeMB = selected.size / (1024 * 1024);

      if (sizeMB > MAX_FILE_SIZE_MB) {
        setError(`File too large (${sizeMB.toFixed(1)}MB). Max upload size is ${MAX_FILE_SIZE_MB}MB — try a shorter clip. Full-length interview support coming soon.`);
        setFile(null);
        return;
      }

      setFile(selected);
      setError("");
    }
  };

  const handleTranscribe = async () => {
    if (!file) {
      setError("Please select an audio file");
      return;
    }

    setLoading(true);
    setError("");
    setTranscript("");
    setSummary(null);

    try {
      const formData = new FormData();
      formData.append("audio", file);

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Transcription failed");
      }

      const data = await response.json();
      const transcriptText = data.transcript;

      const summaryResponse = await fetch("/api/summarize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ transcript: transcriptText }),
      });

      if (!summaryResponse.ok) {
        throw new Error("Summary generation failed");
      }

      const summaryData = await summaryResponse.json();

      setTranscript(transcriptText);
      setSummary(summaryData.summary);
    } catch (err) {
      setError("Failed to process audio. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoEmail) return;

    try {
      const { supabase } = await import("@/lib/supabase");
      const { error } = await supabase
        .from("Waitlist")
        .insert([{ email: demoEmail }]);

      if (error) throw error;

      setDemoSubmitted(true);
    } catch (error) {
      console.error("Error saving email:", error);
      alert("Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <Link href="/" className="text-xl font-bold tracking-tight">
          <span className="text-blue-400">Note</span>
          <span className="text-purple-400">Hire</span>
        </Link>
        <Link
          href="/"
          className="text-sm font-medium text-zinc-400 hover:text-white transition-colors"
        >
          Back to Home
        </Link>
      </nav>

      {/* Demo Section */}
      <section className="max-w-4xl mx-auto px-6 pt-20 pb-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 text-white">
            Try the Demo
          </h1>
          <p className="text-lg text-zinc-400">
            Upload an interview recording and see AI transcription in action
          </p>
        </div>

        {/* Upload Area */}
        <div className="max-w-2xl mx-auto">
          <div className="bg-zinc-900 border-2 border-dashed border-zinc-800 rounded-2xl p-8 text-center mb-6">
            <input
              type="file"
              accept="audio/*"
              onChange={handleFileChange}
              className="hidden"
              id="audio-upload"
            />
            <label
              htmlFor="audio-upload"
              className="cursor-pointer block"
            >
              <div className="text-5xl mb-4">🎙️</div>
              {file ? (
                <div className="text-white mb-2">
                  {file.name} <span className="text-zinc-500">({(file.size / (1024 * 1024)).toFixed(1)}MB)</span>
                </div>
              ) : (
                <div className="text-zinc-400 mb-2">
                  Click to upload audio file
                </div>
              )}
              <div className="text-sm text-zinc-600">
                Supports MP3, WAV, M4A, and more (max {MAX_FILE_SIZE_MB}MB)
              </div>
            </label>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-center">
              {error}
            </div>
          )}

          <button
            onClick={handleTranscribe}
            disabled={!file || loading}
            className="w-full px-8 py-4 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-lg mb-8"
          >
            {loading ? "Transcribing & Analyzing..." : "Transcribe & Analyze"}
          </button>

          {/* Results Display */}
          {summary && transcript && (
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-blue-900/20 to-purple-900/20 border border-blue-500/30 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-6">
                  <span className="text-2xl">🎯</span>
                  <h2 className="text-2xl font-bold text-white">
                    Recruiter Notes
                  </h2>
                </div>

                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold text-blue-400 uppercase tracking-wide mb-2">
                      Candidate Summary
                    </h3>
                    <p className="text-zinc-200 leading-relaxed">
                      {summary.candidateSummary}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-green-400 uppercase tracking-wide mb-2">
                      Key Strengths
                    </h3>
                    <ul className="space-y-2">
                      {summary.keyStrengths.map((strength, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-zinc-200">
                          <span className="text-green-400 mt-1">✓</span>
                          <span>{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-yellow-400 uppercase tracking-wide mb-2">
                      Areas of Concern
                    </h3>
                    <ul className="space-y-2">
                      {summary.areasOfConcern.map((concern, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-zinc-200">
                          <span className="text-yellow-400 mt-1">⚠</span>
                          <span>{concern}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-purple-400 uppercase tracking-wide mb-2">
                      Recommended Next Steps
                    </h3>
                    <ul className="space-y-2">
                      {summary.nextSteps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-zinc-200">
                          <span className="text-purple-400 mt-1">→</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <details className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
                <summary className="px-6 py-4 cursor-pointer hover:bg-zinc-800/50 transition-colors">
                  <span className="text-lg font-semibold text-white">
                    View Full Transcript
                  </span>
                </summary>
                <div className="px-6 pb-6 text-zinc-400 leading-relaxed text-sm">
                  {transcript}
                </div>
              </details>

              {/* Demo Call CTA */}
              <div className="bg-gradient-to-br from-green-900/20 to-blue-900/20 border border-green-500/30 rounded-2xl p-8 text-center">
                <h3 className="text-2xl font-bold text-white mb-3">
                  Want this for your team?
                </h3>
                <p className="text-zinc-300 mb-6 max-w-lg mx-auto">
                  Book a 15-min demo call. We'll walk through your interview process and show you how NoteHire saves 5+ hours/week per recruiter.
                </p>
                {demoSubmitted ? (
                  <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400">
                    Thanks! We'll reach out within 24 hours to schedule your demo.
                  </div>
                ) : (
                  <form onSubmit={handleDemoRequest} className="max-w-md mx-auto flex gap-3">
                    <input
                      type="email"
                      placeholder="Your work email"
                      value={demoEmail}
                      onChange={(e) => setDemoEmail(e.target.value)}
                      required
                      className="flex-1 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-green-500 transition-colors"
                    />
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-green-500 to-blue-500 text-white font-semibold hover:from-green-600 hover:to-blue-600 transition-all whitespace-nowrap"
                    >
                      Book Demo
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
