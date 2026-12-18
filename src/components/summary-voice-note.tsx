"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/lib/types";

export function SummaryVoiceNote({ text, language }: { text: string; language: Language }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const timer = window.setTimeout(() => setUrl(objectUrl), 0);
    return () => { window.clearTimeout(timer); URL.revokeObjectURL(objectUrl); };
  }, [file]);

  async function prepare() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/say", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, language }),
      });
      if (!response.ok) throw new Error("Voice note could not be prepared. Try again.");
      const audio = await response.blob();
      if (!audio.size || !audio.type.startsWith("audio/")) throw new Error("No voice note came back. Try again.");
      setFile(new File([audio], audio.type.includes("wav") ? "gbese-week.wav" : "gbese-week.mp3", { type: audio.type }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Voice note could not be prepared. Try again.");
    } finally { setBusy(false); }
  }

  async function share() {
    if (!file) return;
    try { await navigator.share({ files: [file], title: "Gbese Book weekly summary" }); }
    catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) setError("Sharing did not finish. You can download the voice note instead.");
    }
  }

  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });
  return <div className="summary-voice-note">
    {!file ? <button className="paper-button" type="button" disabled={busy} onClick={() => void prepare()}>{busy ? "Preparing voice note…" : "Prepare voice note"}</button> : <>
      {url && <audio controls src={url} aria-label="Weekly summary voice note" />}
      <div className="summary-voice-note__actions">
        {canShare && <button className="paper-button" type="button" onClick={() => void share()}>Share voice note</button>}
        {url && <a className="paper-button" href={url} download={file.name}>Download audio</a>}
      </div>
    </>}
    {error && <p role="alert" className="inline-error">{error}</p>}
  </div>;
}
