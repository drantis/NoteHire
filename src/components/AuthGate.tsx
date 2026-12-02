"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

/** Renders children only for signed-in users. Everyone else gets a magic-link form. */
export default function AuthGate({
  children,
}: {
  children: (session: Session) => React.ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/app` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  };

  if (!ready) return <div className="min-h-screen bg-zinc-950" />;
  if (session) return <>{children(session)}</>;

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      <nav className="px-6 py-5 max-w-6xl w-full mx-auto">
        <Link href="/" className="text-xl font-bold tracking-tight">
          <span className="text-blue-400">Note</span>
          <span className="text-purple-400">Hire</span>
        </Link>
      </nav>
      <div className="flex-1 flex items-center justify-center px-6 pb-24">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold text-white mb-2">Sign in</h1>
          <p className="text-zinc-400 mb-8">
            We will email you a one-time link. No password.
          </p>
          {sent ? (
            <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400">
              Check {email} for your sign-in link.
            </div>
          ) : (
            <form onSubmit={send} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold disabled:opacity-50"
              >
                {busy ? "Sending..." : "Email me a link"}
              </button>
              {error && <p className="text-sm text-red-400">{error}</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
