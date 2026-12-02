"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthGate from "@/components/AuthGate";
import SummaryCard, { Summary } from "@/components/SummaryCard";
import { supabase } from "@/lib/supabase";

interface Note {
  id: string;
  title: string;
  source: string;
  status: "processing" | "done" | "error";
  transcript: string | null;
  summary: Summary | null;
  error: string | null;
  created_at: string;
}

export default function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await supabase.from("notes").select("*").eq("id", id).maybeSingle();
      if (!alive) return;
      if (!data) setMissing(true);
      else setNote(data as Note);
    };
    load();
    const poll = setInterval(() => {
      setNote((cur) => {
        if (!cur || cur.status === "processing") load();
        return cur;
      });
    }, 4000);
    return () => {
      alive = false;
      clearInterval(poll);
    };
  }, [id]);

  const remove = async () => {
    if (!confirm("Delete this note and its transcript?")) return;
    await supabase.from("notes").delete().eq("id", id);
    router.push("/app");
  };

  return (
    <AuthGate>
      {() => (
        <div className="min-h-screen bg-zinc-950">
          <nav className="flex items-center justify-between px-6 py-5 max-w-3xl mx-auto">
            <Link href="/app" className="text-sm text-zinc-400 hover:text-white transition-colors">
              ← All notes
            </Link>
            {note && (
              <button onClick={remove} className="text-sm text-zinc-500 hover:text-red-400 transition-colors">
                Delete
              </button>
            )}
          </nav>
          <main className="max-w-3xl mx-auto px-6 pb-24">
            {missing && <p className="text-zinc-400">That note does not exist.</p>}
            {!note && !missing && <p className="text-zinc-500">Loading...</p>}
            {note && (
              <>
                <h1 className="text-3xl font-bold text-white mb-1">{note.title}</h1>
                <p className="text-sm text-zinc-500 mb-8">
                  {note.source} · {new Date(note.created_at).toLocaleString()}
                </p>

                {note.status === "processing" && (
                  <div className="p-6 rounded-2xl bg-yellow-500/5 border border-yellow-500/20 text-yellow-200">
                    Transcribing and writing your notes. This page updates by itself.
                  </div>
                )}
                {note.status === "error" && (
                  <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-300">
                    {note.error ?? "Processing failed."}
                  </div>
                )}
                {note.status === "done" && note.summary && (
                  <div className="space-y-6">
                    <SummaryCard title={note.title} summary={note.summary} />
                    <details className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
                      <summary className="px-6 py-4 cursor-pointer hover:bg-zinc-800/50 transition-colors">
                        <span className="text-lg font-semibold text-white">Full transcript</span>
                      </summary>
                      <div className="px-6 pb-6 text-zinc-400 leading-relaxed text-sm whitespace-pre-wrap">
                        {note.transcript}
                      </div>
                    </details>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      )}
    </AuthGate>
  );
}
