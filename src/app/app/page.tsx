"use client";

import { useState } from "react";
import Link from "next/link";
import AuthGate from "@/components/AuthGate";
import Integrations from "@/components/Integrations";
import NewNote from "@/components/NewNote";
import NotesList from "@/components/NotesList";
import { supabase } from "@/lib/supabase";

export default function AppHome() {
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <AuthGate>
      {(session) => (
        <div className="min-h-screen bg-zinc-950">
          <nav className="flex items-center justify-between px-6 py-5 max-w-4xl mx-auto">
            <Link href="/" className="text-xl font-bold tracking-tight">
              <span className="text-blue-400">Note</span>
              <span className="text-purple-400">Hire</span>
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-zinc-500 hidden sm:inline">{session.user.email}</span>
              <button
                onClick={() => supabase.auth.signOut()}
                className="text-zinc-400 hover:text-white transition-colors"
              >
                Sign out
              </button>
            </div>
          </nav>
          <main className="max-w-4xl mx-auto px-6 pb-24 space-y-12">
            <Integrations onImported={refresh} />
            <NewNote onCreated={refresh} />
            <NotesList refreshKey={refreshKey} />
          </main>
        </div>
      )}
    </AuthGate>
  );
}
