"use client";

import { useState } from "react";
import AudioCapture, { CaptureSource } from "./AudioCapture";
import { authedFetch } from "@/lib/client-auth";
import { supabase } from "@/lib/supabase";

/** Signed-in capture: no size limit. Audio goes to Storage, then the server processes it. */
export default function NewNote({ onCreated }: { onCreated: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<CaptureSource>("upload");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const urlRes = await authedFetch("/api/notes/upload-url", {
        method: "POST",
        body: JSON.stringify({ filename: file.name }),
      });
      if (!urlRes.ok) throw new Error("Could not start the upload");
      const { path, token } = await urlRes.json();

      const up = await supabase.storage
        .from("recordings")
        .uploadToSignedUrl(path, token, file, { contentType: file.type });
      if (up.error) throw new Error(up.error.message);

      const res = await authedFetch("/api/notes", {
        method: "POST",
        body: JSON.stringify({ path, source, title }),
      });
      if (!res.ok) throw new Error("Could not create the note");

      setFile(null);
      setTitle("");
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h2 className="text-lg font-semibold text-white mb-1">New note</h2>
      <p className="text-sm text-zinc-500 mb-4">
        Upload a recording, or record a call from your mic or a meeting tab.
      </p>
      <AudioCapture
        disabled={busy}
        onReady={(f, s) => {
          setFile(f);
          setSource(s);
          setError("");
        }}
      />
      {file && (
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title, e.g. Jane Doe, Senior Engineer"
            maxLength={120}
            className="flex-1 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={submit}
            disabled={busy}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {busy ? "Uploading..." : "Create notes"}
          </button>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    </section>
  );
}
