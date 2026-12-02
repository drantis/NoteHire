"use client";

import { useCallback, useEffect, useState } from "react";
import { authedFetch } from "@/lib/client-auth";

type Provider = "zoom" | "teams" | "slack";

interface Status {
  provider: Provider;
  configured: boolean;
  connected: boolean;
  displayName: string | null;
  channel: string | null;
}

interface Recording {
  id: string;
  title: string;
  startedAt: string;
  sizeBytes?: number;
}

const META: Record<Provider, { name: string; blurb: string; badge: string; canImport: boolean }> = {
  zoom: {
    name: "Zoom",
    blurb: "Cloud recordings import themselves when a meeting ends.",
    badge: "bg-blue-500/15 text-blue-300",
    canImport: true,
  },
  teams: {
    name: "Microsoft Teams",
    blurb: "Pull meeting recordings from your OneDrive Recordings folder.",
    badge: "bg-indigo-500/15 text-indigo-300",
    canImport: true,
  },
  slack: {
    name: "Slack",
    blurb: "Drop an audio file in a channel for a summary. Finished notes post to your channel.",
    badge: "bg-emerald-500/15 text-emerald-300",
    canImport: false,
  },
};

export default function Integrations({ onImported }: { onImported: () => void }) {
  const [items, setItems] = useState<Status[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [importing, setImporting] = useState<Provider | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Read the OAuth result from the URL once. This component only renders after sign-in, so it never runs on the server.
  const [message, setMessage] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const done = q.get("connected");
    if (done) return `${META[done as Provider]?.name ?? "App"} connected.`;
    if (q.get("error")) return "Connecting failed. Try again, and check you approved every permission.";
    return "";
  });

  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let alive = true;
    authedFetch("/api/integrations")
      .then(async (res) => {
        if (alive && res.ok) setItems((await res.json()).integrations);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("connected") || q.has("error")) window.history.replaceState({}, "", "/app");
  }, []);

  const connect = async (p: Provider) => {
    setBusy(p);
    const res = await authedFetch(`/api/integrations/${p}/connect`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      window.location.assign(data.url);
      return;
    }
    setBusy(null);
    setMessage(
      data.error === "not_configured"
        ? `${META[p].name} is not switched on for this deployment yet.`
        : "Could not start the connection."
    );
  };

  const disconnect = async (p: Provider) => {
    if (!confirm(`Disconnect ${META[p].name}? Existing notes are kept.`)) return;
    setBusy(p);
    await authedFetch(`/api/integrations/${p}`, { method: "DELETE" });
    setBusy(null);
    load();
  };

  return (
    <section>
      <h2 className="text-lg font-semibold text-white mb-1">Connections</h2>
      <p className="text-sm text-zinc-500 mb-4">
        Connect your meeting tools so recordings reach NoteHire without uploading anything.
      </p>
      {message && (
        <div className="mb-4 p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-300">
          {message}
        </div>
      )}
      <div className="grid md:grid-cols-3 gap-4">
        {(loading ? [] : items).map((s) => {
          const m = META[s.provider];
          return (
            <div key={s.provider} className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-white">{m.name}</h3>
                {s.connected && (
                  <span className={`text-xs px-2 py-0.5 rounded-full ${m.badge}`}>Connected</span>
                )}
              </div>
              <p className="text-sm text-zinc-400 mb-4 flex-1">{m.blurb}</p>
              {s.connected && (
                <p className="text-xs text-zinc-500 mb-3 truncate">
                  {s.displayName}
                  {s.channel ? ` · posting to ${s.channel}` : ""}
                </p>
              )}
              <div className="flex gap-2">
                {s.connected ? (
                  <>
                    {m.canImport && (
                      <button
                        onClick={() => setImporting(s.provider)}
                        className="flex-1 px-3 py-2 rounded-lg text-sm font-medium bg-zinc-800 text-white hover:bg-zinc-700 transition-colors"
                      >
                        Import recordings
                      </button>
                    )}
                    <button
                      onClick={() => disconnect(s.provider)}
                      disabled={busy === s.provider}
                      className="px-3 py-2 rounded-lg text-sm text-zinc-400 hover:text-white border border-zinc-800 transition-colors"
                    >
                      Disconnect
                    </button>
                  </>
                ) : s.configured ? (
                  <button
                    onClick={() => connect(s.provider)}
                    disabled={busy === s.provider}
                    className="flex-1 px-3 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-blue-500 to-purple-500 text-white disabled:opacity-50"
                  >
                    {busy === s.provider ? "Opening..." : `Connect ${m.name}`}
                  </button>
                ) : (
                  <span className="flex-1 px-3 py-2 rounded-lg text-sm text-center text-zinc-500 border border-dashed border-zinc-800">
                    Coming soon
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {importing && (
        <ImportModal
          provider={importing}
          onClose={() => setImporting(null)}
          onImported={() => {
            setImporting(null);
            onImported();
          }}
        />
      )}
    </section>
  );
}

function ImportModal({
  provider,
  onClose,
  onImported,
}: {
  provider: Provider;
  onClose: () => void;
  onImported: () => void;
}) {
  const [recordings, setRecordings] = useState<Recording[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    authedFetch(`/api/integrations/${provider}/recordings`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Could not load recordings");
        setRecordings(d.recordings);
      })
      .catch((e: Error) => setError(e.message));
  }, [provider]);

  const importOne = async (id: string) => {
    setBusyId(id);
    setError("");
    const res = await authedFetch(`/api/integrations/${provider}/recordings`, {
      method: "POST",
      body: JSON.stringify({ id }),
    });
    const d = await res.json().catch(() => ({}));
    setBusyId("");
    if (res.ok) onImported();
    else setError(res.status === 409 ? "You already imported that one." : d.error ?? "Import failed");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl bg-zinc-900 border border-zinc-800 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">
            Import from {META[provider].name}
          </h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-white" aria-label="Close">
            ✕
          </button>
        </div>
        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
        {!recordings && !error && <p className="text-sm text-zinc-500">Loading...</p>}
        {recordings?.length === 0 && (
          <p className="text-sm text-zinc-500">
            No recordings found.{" "}
            {provider === "teams"
              ? "Teams saves recordings to the organizer's OneDrive, so you only see meetings you organized."
              : "Zoom lists cloud recordings from the last 30 days."}
          </p>
        )}
        <ul className="divide-y divide-zinc-800">
          {recordings?.map((r) => (
            <li key={r.id} className="py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white truncate">{r.title}</div>
                <div className="text-xs text-zinc-500">
                  {new Date(r.startedAt).toLocaleString()}
                  {r.sizeBytes ? ` · ${(r.sizeBytes / 1048576).toFixed(0)}MB` : ""}
                </div>
              </div>
              <button
                onClick={() => importOne(r.id)}
                disabled={busyId === r.id}
                className="px-3 py-1.5 rounded-lg text-sm bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-50"
              >
                {busyId === r.id ? "..." : "Import"}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
