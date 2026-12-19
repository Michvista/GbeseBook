"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { addDaysISO, lagosDate, nairaToKobo } from "@/lib/domain";
import type { VoiceDraft } from "@/lib/types";

const practiceSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100" viewBox="0 0 900 1100"><rect width="900" height="1100" fill="#f4eedc"/><g stroke="#a9c1e0" stroke-width="3">${Array.from({ length: 18 }, (_, i) => `<path d="M0 ${100 + i * 50}h900"/>`).join("")}</g><path d="M130 0v1100" stroke="#d9473b" stroke-width="5"/><g fill="#1f3a93" font-family="cursive" font-size="38"><text x="165" y="145">Iya Bisi — 2 Indomie + Peak — 1800 — Friday</text><text x="165" y="245">Emeka — rice + oil — 2500 — next Monday</text><text x="165" y="345">Mama Nkechi — soap — 1200</text></g><g stroke="#d9473b" stroke-width="5" fill="none"><ellipse cx="710" cy="130" rx="90" ry="35"/><path d="M170 270c120 20 350 18 490 0"/></g></svg>`;
const PRACTICE_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(practiceSvg)}`;

function practiceDrafts(): VoiceDraft[] {
  const today = lagosDate();
  return [
    { intent: "debt", customer: { existingId: null, spokenName: "Iya Bisi" }, items: [{ name: "2 Indomie and Peak milk", qty: 1, priceNaira: null }], amountNaira: 1800, dueDate: addDaysISO(today, 3), language: "pcm", transcript: "Practice scan: Iya Bisi — 2 Indomie + Peak — 1800 — Friday", confidence: "high", question: null },
    { intent: "debt", customer: { existingId: null, spokenName: "Emeka" }, items: [{ name: "Rice and groundnut oil", qty: 1, priceNaira: null }], amountNaira: 2500, dueDate: addDaysISO(today, 5), language: "en", transcript: "Practice scan: Emeka — rice + oil — 2500 — next Monday", confidence: "high", question: null },
    { intent: "debt", customer: { existingId: null, spokenName: "Mama Nkechi" }, items: [{ name: "Soap", qty: 1, priceNaira: null }], amountNaira: 1200, dueDate: addDaysISO(today, 7), language: "pcm", transcript: "Practice scan: Mama Nkechi — soap — 1200", confidence: "low", question: "No pay day on this line. I set it to one week from today. Change am if e no correct." },
  ];
}

function blankDraft(): VoiceDraft {
  return { intent: "debt", customer: { existingId: null, spokenName: "" }, items: [{ name: "Added by hand", qty: 1, priceNaira: null }], amountNaira: null, dueDate: addDaysISO(lagosDate(), 7), language: "pcm", transcript: "Added by hand from a scanned page", confidence: "high", question: null };
}

export function ScanScreen() {
  const { addEntry, showToast, snapshot } = useLedger();
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [drafts, setDrafts] = useState<VoiceDraft[]>([]);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [practice, setPractice] = useState(false);
  useEffect(() => () => {
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
  }, [preview]);

  async function scan() {
    if (!file) return;
    setScanning(true);
    setError("");
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await fetch("/api/scan", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "I no fit read this page. Try better light or use the practice page.");
      setDrafts(data.drafts);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Scan no work. Try again.");
    } finally {
      setScanning(false);
    }
  }

  function usePractice() {
    setPreview(PRACTICE_IMAGE);
    setFile(null);
    setPractice(true);
    setDrafts(practiceDrafts());
    setError("");
  }

  function removeDraft(index: number) {
    setDrafts((current) => current.filter((_, draftIndex) => draftIndex !== index));
  }

  function addLineByHand() {
    setDrafts((current) => [...current, blankDraft()]);
    setError("");
  }

  function updateDraft(index: number, patch: { name?: string; amount?: string; dueDate?: string }) {
    setDrafts((current) => current.map((draft, draftIndex) => {
      if (draftIndex !== index) return draft;
      return {
        ...draft,
        customer: patch.name === undefined ? draft.customer : { ...draft.customer, spokenName: patch.name, existingId: null },
        amountNaira: patch.amount === undefined ? draft.amountNaira : Number(patch.amount.replace(/[^\d.]/g, "")) || null,
        dueDate: patch.dueDate === undefined ? draft.dueDate : patch.dueDate || null,
      };
    }));
  }

  async function saveAll() {
    setSaving(true);
    setError("");
    try {
      if (!drafts.length || drafts.some((draft) => !draft.amountNaira || draft.amountNaira <= 0 || !draft.customer.spokenName.trim())) {
        throw new Error("Check the name and amount on every line before saving.");
      }
      const count = drafts.length;
      for (const draft of drafts) {
        const matchingCustomer = snapshot.customers.find((customer) => customer.shopId === snapshot.shop.id && customer.displayName.toLowerCase() === draft.customer.spokenName.trim().toLowerCase());
        await addEntry({
          customerId: draft.customer.existingId ?? matchingCustomer?.id,
          customerName: draft.customer.spokenName,
          items: draft.items.map((item) => ({ name: item.name, qty: item.qty, priceKobo: item.priceNaira === null ? null : nairaToKobo(item.priceNaira) })),
          amountKobo: nairaToKobo(draft.amountNaira!),
          dueDate: draft.dueDate ?? addDaysISO(lagosDate(), 7),
          source: "scan",
          transcript: draft.transcript,
        });
        setDrafts((current) => current.filter((item) => item !== draft));
      }
      showToast(`${count} line${count === 1 ? "" : "s"} don enter your book.`);
      setDrafts([]);
      setPreview(null);
      setPractice(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The lines never save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="scan-page">
      <header className="scan-heading"><p>Bring your old book in</p><h1>Take one clear photo.</h1><span>Check the names and amounts before saving them.</span></header>
      <ol className="scan-steps" aria-label="How to scan a book page"><li aria-current={preview ? undefined : "step"}><b>1</b><span>Take photo</span></li><li aria-current={drafts.length ? "step" : undefined}><b>2</b><span>Check lines</span></li><li><b>3</b><span>Save to book</span></li></ol>
      <section className={`scan-viewfinder ${preview ? "has-preview" : ""}`} aria-label={preview ? "Selected notebook page" : "Photo framing area"}>
        {preview ? <><Image src={preview} alt={practice ? "Practice handwritten notebook page" : "Notebook page ready to scan"} width={900} height={1100} unoptimized /><div className="scan-highlights" aria-hidden="true"><i /><i /><i /></div></> : <><span className="scan-camera-mark"><Icon name="camera" width={34} height={34} /></span><p>Place one flat page inside the frame.</p><span>Bright light. No shadow. Keep it straight.</span></>}
        <span className="viewfinder-corner viewfinder-corner--tl" /><span className="viewfinder-corner viewfinder-corner--tr" /><span className="viewfinder-corner viewfinder-corner--bl" /><span className="viewfinder-corner viewfinder-corner--br" />
      </section>
      <div className="scan-actions">
        <label className="scan-capture"><Icon name="camera" />{preview ? "Choose another photo" : "Take a photo"}<input type="file" accept="image/*" capture="environment" onChange={(event) => { const selected = event.target.files?.[0]; if (!selected) return; if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); setFile(selected); setPreview(URL.createObjectURL(selected)); setDrafts([]); setPractice(false); setError(""); }} /></label>
        <button className="scan-practice" type="button" onClick={usePractice}><Icon name="play" /> Try a sample page</button>
      </div>
      {file ? <button className="ink-button ink-button--full scan-read" type="button" onClick={() => void scan()} disabled={scanning}>{scanning ? "Reading the handwriting…" : "Read this page"}<Icon name="scan" /></button> : null}
      {practice ? <p className="demo-disclosure">Practice scan uses known sample lines—no AI call and no claim say your handwriting don scan.</p> : null}
      {error ? <div className="inline-error" role="alert">{error}</div> : null}

      {drafts.length ? (
        <section className="scan-results" aria-label="Lines read from the page">
          <div className="section-heading"><h2>Check {drafts.length === 1 ? "the line" : `the ${drafts.length} lines`}</h2><span>Fix anything wey no correct</span></div>
          {drafts.map((draft, index) => (
            <article className={`scan-draft ${draft.confidence === "low" ? "is-unsure" : ""}`} key={index}>
              <div className="scan-draft__top"><span className="scan-draft__line">Line {index + 1}</span><button type="button" className="text-button scan-draft__remove" onClick={() => removeDraft(index)} aria-label={`Remove line ${index + 1}`}><Icon name="x" width={16} height={16} /> Remove</button></div>
              <div className="scan-draft__fields">
                <label><span>Name</span><input value={draft.customer.spokenName} onChange={(event) => updateDraft(index, { name: event.target.value })} placeholder="Customer name" /></label>
                <label><span>Amount (₦)</span><input value={draft.amountNaira ?? ""} onChange={(event) => updateDraft(index, { amount: event.target.value })} inputMode="decimal" placeholder="0" /></label>
                <label><span>Pay day</span><input type="date" value={draft.dueDate ?? ""} onChange={(event) => updateDraft(index, { dueDate: event.target.value })} /></label>
              </div>
              <p className="scan-draft__items">{draft.items.map((item) => item.name).join(" and ")}</p>
              {draft.question ? <p className="scan-draft__question"><Icon name="info" width={16} height={16} /> {draft.question}</p> : null}
            </article>
          ))}
          <button className="paper-button scan-add-line" type="button" onClick={addLineByHand}><Icon name="plus" width={18} height={18} /> Add a line by hand</button>
          <button className="ink-button ink-button--full" type="button" onClick={() => void saveAll()} disabled={saving}>{saving ? "Saving the lines…" : `Save ${drafts.length === 1 ? "this line" : `all ${drafts.length} lines`} to my book`}<Icon name="check" /></button>
        </section>
      ) : null}
      {error && !drafts.length ? <button className="paper-button scan-add-line" type="button" onClick={addLineByHand}><Icon name="plus" width={18} height={18} /> Add the lines by hand</button> : null}
      <aside className="scan-privacy"><strong>Your page stays yours.</strong><p>Only the photo you choose is sent for reading. Every line stays a draft until you check and save it.</p></aside>
    </div>
  );
}
