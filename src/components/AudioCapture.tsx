"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export type CaptureSource = "upload" | "mic" | "tab";

interface Props {
  /** Called when the user has a file ready (picked or finished recording). */
  onReady: (file: File, source: CaptureSource) => void;
  /** Hard cap in bytes. Recording stops itself at the cap. Omit for no cap. */
  maxBytes?: number;
  disabled?: boolean;
}

const TABS: { id: CaptureSource; label: string }[] = [
  { id: "upload", label: "Upload file" },
  { id: "mic", label: "Microphone" },
  { id: "tab", label: "Meeting tab" },
];

function pickMime(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return options.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

function fmt(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

export default function AudioCapture({ onReady, maxBytes, disabled }: Props) {
  const [mode, setMode] = useState<CaptureSource>("upload");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [withMic, setWithMic] = useState(true);
  const [error, setError] = useState("");
  // Tab capture does not exist on phones or older browsers. False on the server, real value on the client.
  const canShareTab = useSyncExternalStore(
    () => () => {},
    () => !!navigator.mediaDevices?.getDisplayMedia,
    () => false
  );
  const [picked, setPicked] = useState<File | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bytesRef = useRef(0);
  const sourceRef = useRef<CaptureSource>("mic");

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  const cleanup = useCallback(() => {
    streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streamsRef.current = [];
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  const start = async (source: "mic" | "tab") => {
    setError("");
    setPicked(null);
    try {
      let recordStream: MediaStream;

      if (source === "mic") {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamsRef.current = [mic];
        recordStream = mic;
      } else {
        // The browser's picker only offers "share audio" for tabs (and whole screen on Windows).
        const display = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        streamsRef.current = [display];
        if (display.getAudioTracks().length === 0) {
          cleanup();
          setError(
            'No audio was shared. Pick the meeting tab and tick "Also share tab audio".'
          );
          return;
        }
        // Mix the tab (the other people) with the mic (you) into one track.
        const ctx = new AudioContext();
        ctxRef.current = ctx;
        const dest = ctx.createMediaStreamDestination();
        ctx.createMediaStreamSource(new MediaStream(display.getAudioTracks())).connect(dest);
        if (withMic) {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamsRef.current.push(mic);
            ctx.createMediaStreamSource(mic).connect(dest);
          } catch {
            // Mic denied: record the tab only rather than failing the whole capture.
          }
        }
        recordStream = dest.stream;
        // "Stop sharing" in the browser bar ends the recording.
        display.getVideoTracks()[0]?.addEventListener("ended", stop);
      }

      const mime = pickMime();
      const rec = new MediaRecorder(recordStream, {
        ...(mime ? { mimeType: mime } : {}),
        audioBitsPerSecond: 32000, // plenty for speech, keeps files small
      });
      chunksRef.current = [];
      bytesRef.current = 0;
      sourceRef.current = source;

      rec.ondataavailable = (e) => {
        if (e.data.size === 0) return;
        chunksRef.current.push(e.data);
        bytesRef.current += e.data.size;
        if (maxBytes && bytesRef.current >= maxBytes * 0.97) stop();
      };
      rec.onstop = () => {
        const type = rec.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : "webm";
        const file = new File(
          [new Blob(chunksRef.current, { type })],
          `${source === "tab" ? "meeting" : "recording"}-${new Date()
            .toISOString()
            .slice(0, 16)
            .replace(/[:T]/g, "-")}.${ext}`,
          { type }
        );
        cleanup();
        setRecording(false);
        setPicked(file);
        onReady(file, sourceRef.current);
      };

      rec.start(1000);
      recorderRef.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch (e) {
      cleanup();
      const denied = e instanceof DOMException && e.name === "NotAllowedError";
      setError(
        denied
          ? "Permission was denied. Allow access in the browser prompt and try again."
          : "Could not start recording in this browser."
      );
    }
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (maxBytes && f.size > maxBytes) {
      setError(
        `That file is ${(f.size / 1048576).toFixed(1)}MB. The demo takes up to ${(
          maxBytes / 1048576
        ).toFixed(1)}MB. Sign in for full-length interviews.`
      );
      setPicked(null);
      return;
    }
    setError("");
    setPicked(f);
    onReady(f, "upload");
  };

  return (
    <div>
      <div className="flex gap-1 p-1 mb-4 rounded-xl bg-zinc-900 border border-zinc-800" role="tablist">
        {TABS.filter((t) => t.id !== "tab" || canShareTab).map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={mode === t.id}
            disabled={recording || disabled}
            onClick={() => {
              setMode(t.id);
              setError("");
            }}
            className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${
              mode === t.id ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border-2 border-dashed border-zinc-800 bg-zinc-900/60 p-8 text-center">
        {mode === "upload" && (
          <>
            <input
              id="audio-upload"
              type="file"
              accept="audio/*,video/mp4,video/webm"
              className="hidden"
              onChange={onFile}
              disabled={disabled}
            />
            <label htmlFor="audio-upload" className="cursor-pointer block">
              <div className="text-zinc-300 mb-1">
                {picked ? picked.name : "Click to choose a recording"}
              </div>
              <div className="text-sm text-zinc-500">
                {picked
                  ? `${(picked.size / 1048576).toFixed(1)}MB`
                  : `MP3, WAV, M4A, MP4, WebM${
                      maxBytes ? ` (max ${(maxBytes / 1048576).toFixed(1)}MB in the demo)` : ""
                    }`}
              </div>
            </label>
          </>
        )}

        {mode === "mic" && (
          <>
            <p className="text-zinc-400 text-sm mb-4">
              In-person interview, or a call on speaker. Records from your microphone.
            </p>
            <RecordButton
              recording={recording}
              seconds={seconds}
              disabled={disabled}
              onStart={() => start("mic")}
              onStop={stop}
            />
          </>
        )}

        {mode === "tab" && (
          <>
            <p className="text-zinc-400 text-sm mb-1">
              Running Zoom, Teams or Google Meet in the browser? Share that tab and NoteHire
              hears everyone on the call.
            </p>
            <p className="text-zinc-500 text-xs mb-4">
              Chrome and Edge: choose the meeting tab, then tick &quot;Also share tab audio&quot;.
            </p>
            <label className="flex items-center justify-center gap-2 text-sm text-zinc-400 mb-4">
              <input
                type="checkbox"
                checked={withMic}
                disabled={recording}
                onChange={(e) => setWithMic(e.target.checked)}
                className="accent-blue-500"
              />
              Include my microphone
            </label>
            <RecordButton
              recording={recording}
              seconds={seconds}
              disabled={disabled}
              onStart={() => start("tab")}
              onStop={stop}
              startLabel="Share tab and record"
            />
          </>
        )}
      </div>

      {picked && mode !== "upload" && !recording && (
        <p className="mt-3 text-sm text-zinc-400 text-center">
          Captured {fmt(seconds)} ({(picked.size / 1048576).toFixed(1)}MB)
        </p>
      )}
      {error && (
        <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
          {error}
        </div>
      )}
    </div>
  );
}

function RecordButton(props: {
  recording: boolean;
  seconds: number;
  disabled?: boolean;
  onStart: () => void;
  onStop: () => void;
  startLabel?: string;
}) {
  if (props.recording) {
    return (
      <button
        onClick={props.onStop}
        className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 font-medium hover:bg-red-500/25 transition-colors"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
        Stop ({fmt(props.seconds)})
      </button>
    );
  }
  return (
    <button
      onClick={props.onStart}
      disabled={props.disabled}
      className="px-6 py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-white font-medium hover:bg-zinc-700 transition-colors disabled:opacity-50"
    >
      {props.startLabel ?? "Start recording"}
    </button>
  );
}
