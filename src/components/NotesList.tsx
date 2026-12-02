"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export interface NoteRow {
  id: string;
  title: string;
  source: string;
  status: "processing" | "done" | "error";
  error: string | null;
  created_at: string;
  summary: { candidateSummary?: string } | null;
}

const SOURCE_LABEL: Record<string, string> = {
  upload: "Upload",
  mic: "Mic",
  tab: "Meeting tab",
  zoom: "Zoom",
  teams: "Teams",
  slack: "Slack",
};

/** Newest first. Rows update live while a note is processing. */
export default function NotesList({ refreshKey }: { refreshKey: number }) {
  const [notes, setNotes] = useState<NoteRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await supabase
        .from("notes")
        .select("id,title,source,status,error,created_at,summary")
        .order("created_at", { ascending: false })
        .limit(50);
      if (alive) setNotes((data as NoteRow[]) ?? []);
    };
    load();

    const channel = supabase
      .channel("notes-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "notes" }, load)
      .subscribe();
    // Realtime can be switched off for a project, so poll while anything is still processing.
    const poll = setInterval(() => {
      setNotes((cur) => {
        if (cur?.some((n) => n.status === "processing")) load();
        return cur;
      });
    }, 5000);

    return () => {
      alive = false;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [refreshKey]);

  return (
    <section>
      <h2 className="text-lg font-semibold text-white mb-4">Your notes</h2>
      {notes === null && <p className="text-sm text-zinc-500">Loading...</p>}
      {notes?.length === 0 && (
        <p className="text-sm text-zinc-500 p-6 rounded-2xl border border-dashed border-zinc-800 text-center">
          Nothing yet. Connect a meeting app or create your first note above.
        </p>
      )}
      <ul className="space-y-3">
        {notes?.map((n) => (
          <li key={n.id}>
            <Link
              href={`/app/notes/${n.id}`}
              className="block p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-3 mb-1">
                <span className="font-medium text-white truncate flex-1">{n.title}</span>
                <StatusPill status={n.status} />
              </div>
              <div className="text-xs text-zinc-500 mb-1">
                {SOURCE_LABEL[n.source] ?? n.source} · {new Date(n.created_at).toLocaleString()}
              </div>
              {n.status === "done" && n.summary?.candidateSummary && (
                <p className="text-sm text-zinc-400 line-clamp-2">{n.summary.candidateSummary}</p>
              )}
              {n.status === "error" && <p className="text-sm text-red-400">{n.error}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatusPill({ status }: { status: NoteRow["status"] }) {
  const styles = {
    processing: "bg-yellow-500/15 text-yellow-300",
    done: "bg-green-500/15 text-green-300",
    error: "bg-red-500/15 text-red-300",
  }[status];
  const label = { processing: "Processing", done: "Ready", error: "Failed" }[status];
  return <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${styles}`}>{label}</span>;
}
