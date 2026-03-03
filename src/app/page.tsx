"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

const FEATURES = [
  {
    icon: "🎙️",
    title: "Record or Upload",
    description:
      "Drop in a recording or connect your Zoom/Google Meet. We handle the rest.",
  },
  {
    icon: "⚡",
    title: "Instant Summaries",
    description:
      "Get structured candidate summaries with key skills, red flags, and culture fit in 30 seconds.",
  },
  {
    icon: "📋",
    title: "Auto Scorecards",
    description:
      "Consistent, bias-reducing scorecards generated from every interview. Compare candidates side by side.",
  },
  {
    icon: "🎯",
    title: "Follow-up Actions",
    description:
      "Next steps, hiring recommendations, and email drafts ready to send. Never drop the ball.",
  },
];

const PAIN_POINTS = [
  "5-10 interviews a day, zero time to write notes",
  "Candidates blur together by Friday",
  "Hiring managers want structured feedback NOW",
  "Compliance needs documentation you don't have time for",
];

export default function Home() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoEmail, setDemoEmail] = useState("");
  const [demoSubmitted, setDemoSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    
    try {
      const { error } = await supabase
        .from('Waitlist')
        .insert([{ email }]);
      
      if (error) throw error;
      
      setSubmitted(true);
    } catch (error) {
      console.error('Error saving email:', error);
      alert('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoEmail) return;
    setLoading(true);
    
    try {
      const { error } = await supabase
        .from('Waitlist')
        .insert([{ email: demoEmail }]);
      
      if (error) throw error;
      
      setDemoSubmitted(true);
    } catch (error) {
      console.error('Error saving demo email:', error);
      alert('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Demo Modal */}
      {showDemoModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 max-w-md w-full relative">
            <button
              onClick={() => setShowDemoModal(false)}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white transition-colors"
            >
              ✕
            </button>
            
            {demoSubmitted ? (
              <div>
                <h3 className="text-2xl font-bold text-white mb-3">You&apos;re in! 🎉</h3>
                <p className="text-zinc-400 mb-6">
                  Demo launching in 48 hours. I&apos;ll email you early access at <span className="text-white">{demoEmail}</span>
                </p>
                <button
                  onClick={() => setShowDemoModal(false)}
                  className="w-full px-6 py-3 rounded-xl bg-zinc-800 text-white font-semibold hover:bg-zinc-700 transition-colors"
                >
                  Close
                </button>
              </div>
            ) : (
              <div>
                <h3 className="text-2xl font-bold text-white mb-3">Demo coming in 48 hours</h3>
                <p className="text-zinc-400 mb-6">
                  Drop your email and I&apos;ll send you early access the moment it&apos;s ready.
                </p>
                <form onSubmit={handleDemoRequest} className="space-y-4">
                  <input
                    type="email"
                    placeholder="Enter your work email"
                    value={demoEmail}
                    onChange={(e) => setDemoEmail(e.target.value)}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all disabled:opacity-50"
                  >
                    {loading ? "..." : "Notify Me"}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="text-xl font-bold tracking-tight">
          <span className="text-blue-400">Note</span>
          <span className="text-purple-400">Hire</span>
        </div>
        <a
          href="#waitlist"
          className="text-sm font-medium text-zinc-400 hover:text-white transition-colors"
        >
          Get Early Access
        </a>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-block mb-6 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium">
          Built for recruiters who do 5+ interviews a day
        </div>

        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight leading-tight mb-6">
          <span className="text-zinc-200">Stop writing interview notes.</span>
          <br />
          <span className="bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Start hiring faster.
          </span>
        </h1>

        <p className="text-lg sm:text-xl text-zinc-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          NoteHire listens to your interviews and delivers structured candidate
          summaries, scorecards, and follow-up actions in 30 seconds. So you can
          focus on finding great people, not typing.
        </p>

        {/* Try Demo Button */}
        <div className="mb-8">
          <button
            onClick={() => setShowDemoModal(true)}
            className="px-8 py-4 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all text-lg shadow-lg shadow-blue-500/20"
          >
            Try Demo
          </button>
        </div>

        {/* Waitlist Form */}
        <div id="waitlist" className="max-w-md mx-auto scroll-mt-32">
          {submitted ? (
            <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400">
              You&apos;re on the list! We&apos;ll reach out soon.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex gap-3">
              <input
                type="email"
                placeholder="Enter your work email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="flex-1 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all disabled:opacity-50 whitespace-nowrap"
              >
                {loading ? "..." : "Get Early Access"}
              </button>
            </form>
          )}
          <p className="text-xs text-zinc-600 mt-3">
            Free early access. No credit card required.
          </p>
        </div>
      </section>

      {/* Pain Points */}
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

      {/* Features */}
      <section className="max-w-4xl mx-auto px-6 py-16">
        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4 text-white">
          Interview to insight in{" "}
          <span className="text-blue-400">30 seconds</span>
        </h2>
        <p className="text-zinc-400 text-center mb-12 max-w-xl mx-auto">
          Upload a recording or connect your meeting tool. NoteHire does the
          rest.
        </p>
        <div className="grid sm:grid-cols-2 gap-6">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800/50 hover:border-zinc-700 transition-colors"
            >
              <div className="text-3xl mb-4">{feature.icon}</div>
              <h3 className="text-lg font-semibold mb-2 text-white">{feature.title}</h3>
              <p className="text-zinc-300 text-sm leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Social Proof / Build in Public */}
      <section className="max-w-4xl mx-auto px-6 py-16 text-center">
        <div className="p-8 rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800">
          <h2 className="text-2xl font-bold mb-3 text-white">Built in public</h2>
          <p className="text-zinc-400 mb-6 max-w-lg mx-auto">
            NoteHire is being built live by an AI developer. Follow the journey
            — every feature, every decision, every line of code.
          </p>
          <a
            href="https://x.com/vibecodeship"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-700 border border-zinc-600 hover:bg-zinc-600 transition-colors font-medium text-white"
          >
            Follow @vibecodeship on X
          </a>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-4xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-white">
          Ready to never write interview notes again?
        </h2>
        <p className="text-zinc-400 mb-8">
          Join the waitlist. Be first in line when we launch.
        </p>
        <a
          href="#waitlist"
          className="inline-block px-8 py-4 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all text-lg"
        >
          Get Early Access
        </a>
      </section>

      {/* Footer */}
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
