"use client";

import { useState } from "react";
import Link from "next/link";

export default function DemoPage() {
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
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
      setTranscript(data.transcript);
    } catch (err) {
      setError("Failed to transcribe audio. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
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
                <div className="text-white mb-2">{file.name}</div>
              ) : (
                <div className="text-zinc-400 mb-2">
                  Click to upload audio file
                </div>
              )}
              <div className="text-sm text-zinc-600">
                Supports MP3, WAV, M4A, and more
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
            {loading ? "Transcribing..." : "Transcribe Audio"}
          </button>

          {/* Transcript Display */}
          {transcript && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h2 className="text-xl font-bold text-white mb-4">
                Transcript
              </h2>
              <div className="text-zinc-300 leading-relaxed whitespace-pre-wrap">
                {transcript}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
