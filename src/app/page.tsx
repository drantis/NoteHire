"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const SOURCES = [
  {
    name: "Zoom",
    status: "Early access",
    tone: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    title: "Zoom cloud recordings",
    body: "Connect once. When a meeting ends and Zoom finishes processing the recording, NoteHire picks it up and writes the notes. Nothing to download or upload.",
  },
  {
    name: "Microsoft Teams",
    status: "Early access",
    tone: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    title: "Teams recordings",
    body: "Sign in with Microsoft and import any interview from your OneDrive Recordings folder in one click. Read-only access.",
  },
  {
    name: "Slack",
    status: "Early access",
    tone: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    title: "Slack in, Slack out",
    body: "Drop an audio file into a channel and get the summary back in the thread. Notes from Zoom and Teams can post to a channel your hiring team already reads.",
  },
  {
    name: "Any meeting tab",
    status: "Live",
    tone: "bg-green-500/15 text-green-300 border-green-500/30",
    title: "Capture a call in the browser",
    body: "On Zoom, Teams or Google Meet in a browser tab? Share the tab and NoteHire records both sides of the conversation. No admin approval, no bot joining the call.",
  },
  {
    name: "Mic or file",
    status: "Live",
    tone: "bg-green-500/15 text-green-300 border-green-500/30",
    title: "Mic recording or file upload",
    body: "In-person interviews and phone screens still work. Record from your mic or upload MP3, WAV, M4A, MP4 or WebM, full length.",
  },
];

// Live first, so visitors see what exists today before what is coming.
const GROUPS = [
  { status: "Live", heading: "Available now", note: "Works today, no setup on the meeting side." },
  { status: "Early access", heading: "Early access", note: "Connect your meeting apps. Join the waitlist to get in." },
];

const STEPS = [
  { n: "1", title: "Connect", body: "Link Zoom, Teams or Slack, or just share a browser tab." },
  { n: "2", title: "Interview", body: "Run your call like normal. No bot in the room, no recording to manage." },
  { n: "3", title: "Read the notes", body: "A summary, strengths, concerns and next steps land in the app or in Slack." },
];

const OUTPUTS = [
  "Speaker-labelled transcript",
  "Candidate summary",
  "Strengths and concerns",
  "Recommended next steps",
  "One-click copy for your ATS",
  "Posted to your Slack channel",
];

const PAIN_POINTS = [
  "5-10 interviews a day, zero time to write notes",
  "Candidates blur together by Friday",
  "Hiring managers want structured feedback now",
  "Recordings pile up in Zoom and Teams and nobody rewatches them",
];

export default function Home() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const { error } = await supabase.from("Waitlist").insert([{ email }]);
      if (error) throw error;
      setSubmitted(true);
    } catch (error) {
      console.error("Error saving email:", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const waitlistForm = (
    <div className="max-w-md mx-auto">
      {submitted ? (
        <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400">
          You&apos;re on the list. We&apos;ll reach out soon.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="email"
            placeholder="Enter your work email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? "..." : "Get early access"}
          </button>
        </form>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950">
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="text-xl font-bold tracking-tight">
          <span className="text-blue-400">Note</span>
          <span className="text-purple-400">Hire</span>
        </div>
        <div className="flex items-center gap-6 text-sm font-medium text-zinc-400">
          <a href="#integrations" className="hidden sm:inline hover:text-white transition-colors">
            Integrations
          </a>
          <a href="#how" className="hidden sm:inline hover:text-white transition-colors">
            How it works
          </a>
          <Link href="/demo" className="hover:text-white transition-colors">
            Demo
          </Link>
          <Link
            href="/app"
            className="px-4 py-2 rounded-lg border border-zinc-800 text-zinc-200 hover:border-zinc-600 transition-colors"
          >
            Sign in
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 pt-16 pb-16 text-center">
        <div className="inline-block mb-6 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium">
          Zoom, Microsoft Teams and Slack integrations in early access
        </div>
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight leading-tight mb-6">
          <span className="text-zinc-200">Interview notes that</span>
          <br />
          <span className="bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            write themselves.
          </span>
        </h1>
        <p className="text-lg sm:text-xl text-zinc-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          Connect the tools you already interview in. When the call ends, NoteHire turns the
          recording into a structured candidate summary and sends it where your team works.
        </p>
        <div id="waitlist" className="scroll-mt-32">
          {waitlistForm}
          <p className="text-xs text-zinc-600 mt-3">Free early access. No credit card required.</p>
        </div>
        <div className="mt-6">
          <Link
            href="/demo"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-medium hover:border-zinc-600 hover:bg-zinc-800 transition-all"
          >
            Try the live demo
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="max-w-4xl mx-auto px-6 py-16 scroll-mt-20">
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest text-center mb-8">
          How it works
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800/50">
              <div className="h-8 w-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold flex items-center justify-center mb-4">
                {s.n}
              </div>
              <h3 className="text-lg font-semibold text-white mb-1">{s.title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Integrations */}
      <section id="integrations" className="max-w-5xl mx-auto px-6 py-16 scroll-mt-20">
        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4 text-white">
          Bring audio in from <span className="text-blue-400">anywhere</span>
        </h2>
        <p className="text-zinc-400 text-center mb-12 max-w-xl mx-auto">
          No more downloading a recording just to upload it again.
        </p>
        {GROUPS.map((g) => (
          <div key={g.status} className="mb-12 last:mb-0">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-widest">
                {g.heading}
              </h3>
              <p className="text-sm text-zinc-500">{g.note}</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {SOURCES.filter((s) => s.status === g.status).map((s) => (
                <div
                  key={s.name}
                  className="p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800/50 hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-semibold text-zinc-300">{s.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${s.tone}`}>{s.status}</span>
                  </div>
                  <h3 className="text-lg font-semibold mb-2 text-white">{s.title}</h3>
                  <p className="text-zinc-400 text-sm leading-relaxed">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Output preview */}
      <section className="max-w-4xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-3xl font-bold text-white mb-4">
              What you get after <span className="text-purple-400">every call</span>
            </h2>
            <ul className="space-y-3">
              {OUTPUTS.map((o) => (
                <li key={o} className="flex items-center gap-3 text-zinc-300">
                  <span className="text-green-400">✓</span>
                  {o}
                </li>
              ))}
            </ul>
            <p className="text-sm text-zinc-500 mt-6">
              Scorecards and compliance documentation are next on the roadmap.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-white">Senior Backend Engineer</span>
              <span className="text-xs text-zinc-500">Sample</span>
            </div>
            <p className="text-zinc-300 mb-3 leading-relaxed">
              Six years in payments infrastructure, led a migration to event-driven services.
              Strong systems thinking, lighter on people management.
            </p>
            <div className="text-xs font-semibold text-green-400 uppercase tracking-wide mb-1">Strengths</div>
            <p className="text-zinc-400 mb-3">Clear on tradeoffs. Owned an on-call rotation. Mentors juniors.</p>
            <div className="text-xs font-semibold text-yellow-400 uppercase tracking-wide mb-1">Concerns</div>
            <p className="text-zinc-400 mb-3">No direct reports yet. Notice period is three months.</p>
            <div className="text-xs font-semibold text-purple-400 uppercase tracking-wide mb-1">Next steps</div>
            <p className="text-zinc-400">Schedule the system design round. Confirm salary range.</p>
          </div>
        </div>
      </section>

      {/* Pain points */}
      <section className="max-w-4xl mx-auto px-6 py-16">
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest text-center mb-8">
          Sound familiar?
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {PAIN_POINTS.map((point) => (
            <div
              key={point}
              className="flex items-start gap-3 p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/50"
            >
              <span className="text-red-400 mt-0.5">✕</span>
              <span className="text-zinc-300">{point}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy */}
      <section className="max-w-4xl mx-auto px-6 py-8">
        <div className="p-8 rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800">
          <h2 className="text-2xl font-bold mb-5 text-white text-center">Built for candidate data</h2>
          <div className="grid sm:grid-cols-3 gap-6 text-sm">
            <div>
              <div className="font-semibold text-white mb-1">No bot on the call</div>
              <p className="text-zinc-400">
                Candidates see a normal interview. Nothing joins the meeting.
              </p>
            </div>
            <div>
              <div className="font-semibold text-white mb-1">Audio is not kept</div>
              <p className="text-zinc-400">
                Uploaded recordings are deleted as soon as they are transcribed.
              </p>
            </div>
            <div>
              <div className="font-semibold text-white mb-1">Minimal permissions</div>
              <p className="text-zinc-400">
                Read access to recordings, and permission to post in Slack. Connection tokens are encrypted at rest.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-4xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-white">
          Ready to never write interview notes again?
        </h2>
        <p className="text-zinc-400 mb-8">Join the waitlist. Be first in line when we open up.</p>
        {waitlistForm}
      </section>

      <footer className="max-w-6xl mx-auto px-6 py-8 border-t border-zinc-900 flex items-center justify-between text-sm text-zinc-600">
        <div>
          <span className="text-blue-400">Note</span>
          <span className="text-purple-400">Hire</span>
        </div>
        <a
          href="https://x.com/vibecodeship"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-zinc-400 transition-colors"
        >
          @vibecodeship
        </a>
      </footer>
    </div>
  );
}
