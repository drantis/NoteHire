"use client";

import { useState } from "react";
import Link from "next/link";
import AudioCapture from "@/components/AudioCapture";
import SummaryCard, { Summary } from "@/components/SummaryCard";

const MAX_BYTES = 4.5 * 1024 * 1024; // Vercel request body cap for the anonymous demo

export default function DemoPage() {
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoSubmitted, setDemoSubmitted] = useState(false);

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError("");
    setTranscript("");
    setSummary(null);

    try {
      const formData = new FormData();
      formData.append("audio", file);
      const t = await fetch("/api/transcribe", { method: "POST", body: formData });
      if (!t.ok) throw new Error("Transcription failed");
      const { transcript: text } = await t.json();
      if (!text) throw new Error("No speech detected");

      const s = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: text }),
      });
      if (!s.ok) throw new Error("Summary generation failed");

      setTranscript(text);
      setSummary((await s.json()).summary);
    } catch (err) {
      setError(
        err instanceof Error && err.message === "No speech detected"
          ? "We could not hear any speech in that recording."
          : "Failed to process audio. Please try again."
      );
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
      const { error } = await supabase.from("Waitlist").insert([{ email: demoEmail }]);
      if (error) throw error;
      setDemoSubmitted(true);
    } catch (error) {
      console.error("Error saving email:", error);
      alert("Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950">
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <Link href="/" className="text-xl font-bold tracking-tight">
          <span className="text-blue-400">Note</span>
          <span className="text-purple-400">Hire</span>
        </Link>
        <div className="flex items-center gap-6 text-sm font-medium text-zinc-400">
          <Link href="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <Link href="/app" className="hover:text-white transition-colors">
            Sign in
          </Link>
        </div>
      </nav>

      <section className="max-w-2xl mx-auto px-6 pt-16 pb-16">
        <div className="text-center mb-10">
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 text-white">Try the demo</h1>
          <p className="text-lg text-zinc-400">
            Upload a clip, record your mic, or capture a meeting tab. Get structured notes back.
          </p>
        </div>

        <AudioCapture
          maxBytes={MAX_BYTES}
          disabled={loading}
          onReady={(f) => {
            setFile(f);
            setError("");
          }}
        />

        {error && (
          <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-center">
            {error}
          </div>
        )}

        <button
          onClick={handleAnalyze}
          disabled={!file || loading}
          className="w-full mt-6 mb-4 px-8 py-4 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-lg"
        >
          {loading ? "Transcribing and analyzing..." : "Transcribe and analyze"}
        </button>
        <p className="text-center text-sm text-zinc-500 mb-10">
          The demo handles short clips. Full-length interviews, Zoom, Teams and Slack are in the{" "}
          <Link href="/app" className="text-blue-400 hover:underline">
            app
          </Link>
          .
        </p>

        {summary && transcript && (
          <div className="space-y-6">
            <SummaryCard title="Demo interview" summary={summary} />

            <details className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
              <summary className="px-6 py-4 cursor-pointer hover:bg-zinc-800/50 transition-colors">
                <span className="text-lg font-semibold text-white">View full transcript</span>
              </summary>
              <div className="px-6 pb-6 text-zinc-400 leading-relaxed text-sm whitespace-pre-wrap">
                {transcript}
              </div>
            </details>

            <div className="bg-gradient-to-br from-green-900/20 to-blue-900/20 border border-green-500/30 rounded-2xl p-8 text-center">
              <h3 className="text-2xl font-bold text-white mb-3">Want this for your team?</h3>
              <p className="text-zinc-300 mb-6 max-w-lg mx-auto">
                Book a 15-minute call. We will walk through your interview process and set up
                Zoom, Teams or Slack with you.
              </p>
              {demoSubmitted ? (
                <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400">
                  Thanks! We will reach out within 24 hours to schedule your demo.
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
                    Book demo
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
