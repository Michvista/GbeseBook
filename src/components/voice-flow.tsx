"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { PaymentStamp, playPaymentThud } from "@/components/payment-stamp";
import { Sheet } from "@/components/sheet";
import { creditCheck } from "@/lib/credit";
import { formatNaira, lagosDate, nairaToKobo, parseNairaInput, parsePracticeVoice } from "@/lib/domain";
import { getQueuedVoiceNotes, queueVoiceNote, removeQueuedVoiceNote } from "@/lib/offline";
import { speakText, stopSpeaking } from "@/lib/speech";
import type { VoiceDraft } from "@/lib/types";

type VoiceStatus = "idle" | "listening" | "processing" | "confirm" | "queued" | "error" | "saving" | "paid";

const PRACTICE_PHRASE = "Iya Bisi collect two Indomie and one Peak milk, ₦1,800, she go pay Friday";

function BiroWave() {
  return (
    <svg className="biro-wave" viewBox="0 0 300 70" aria-hidden="true">
      <path d="M3 39c8-3 8-23 14-21s4 39 11 36 7-45 14-42 6 54 13 48 8-31 14-29 4 19 11 16 7-36 14-34 7 48 14 44 7-24 14-22 5 34 12 28 7-45 14-41 7 52 14 47 7-28 13-26 5 16 12 15 7-30 14-28 7 43 14 39 7-21 14-19 5 24 12 19 7-30 14-27 6 34 14 30 5-17 12-14" />
    </svg>
  );
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    if (blob.size > 2_000_000) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export function VoiceFlow() {
  const { snapshot, mode, isOnline, addEntry, recordPayment, showToast, pendingVoiceNotes, refreshPendingVoiceNotes } = useLedger();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<VoiceDraft | null>(null);
  const [kind, setKind] = useState<"debt" | "payment">("debt");
  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerPhone, setCustomerPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(lagosDate());
  const [entryItems, setEntryItems] = useState("");
  const [typedText, setTypedText] = useState("");
  const [showTyped, setShowTyped] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [queueId, setQueueId] = useState<string | null>(null);
  const [backgroundSyncReady, setBackgroundSyncReady] = useState(false);
  const [paymentResult, setPaymentResult] = useState<{ full: boolean; balanceKobo: number } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const maximumTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelled = useRef(false);
  const automaticQueueSync = useRef(false);

  const reset = useCallback(() => {
    stopSpeaking();
    setStatus("idle");
    setDraft(null);
    setError("");
    setTypedText("");
    setShowTyped(false);
    setVoiceUrl(null);
    setQueueId(null);
    setBackgroundSyncReady(false);
    setPaymentResult(null);
  }, []);

  const close = useCallback(() => {
    if (recorder.current?.state === "recording") {
      cancelled.current = true;
      recorder.current.stop();
    }
    stream.current?.getTracks().forEach((track) => track.stop());
    if (maximumTimer.current) clearTimeout(maximumTimer.current);
    setOpen(false);
    reset();
  }, [reset]);

  useEffect(() => () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    if (maximumTimer.current) clearTimeout(maximumTimer.current);
    stopSpeaking();
  }, []);

  useEffect(() => {
    if (!isOnline || pendingVoiceNotes < 1 || status !== "idle" || automaticQueueSync.current) return;
    const timer = window.setTimeout(() => {
      automaticQueueSync.current = true;
      setOpen(true);
      void processQueued(true).finally(() => { automaticQueueSync.current = false; });
    }, 350);
    return () => window.clearTimeout(timer);
    // The queue is read at sync time; keep this effect tied to network and queue state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, pendingVoiceNotes, status]);

  useEffect(() => {
    const onBackgroundSyncComplete = () => {
      void refreshPendingVoiceNotes().then(() => {
        if (status === "idle") {
          setOpen(true);
          void processQueued(true);
        }
      });
    };
    window.addEventListener("gbese-voice-sync-complete", onBackgroundSyncComplete);
    return () => window.removeEventListener("gbese-voice-sync-complete", onBackgroundSyncComplete);
    // Read IndexedDB when the worker finishes; pending count can update on the same event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, refreshPendingVoiceNotes]);

  const prepareDraft = useCallback((next: VoiceDraft, audioUrl: string | null = null) => {
    setDraft(next);
    setKind(next.intent === "payment" ? "payment" : "debt");
    setCustomerName(next.customer.spokenName);
    setCustomerId(next.customer.existingId);
    const customer = snapshot.customers.find((item) => item.id === next.customer.existingId);
    setCustomerPhone(customer?.phone ?? "");
    setAmount(String(next.paymentNaira ?? next.amountNaira ?? ""));
    setDueDate(next.dueDate ?? "");
    setEntryItems(next.items.map((item) => `${item.qty > 1 ? `${item.qty} ` : ""}${item.name}`).join(" and "));
    setVoiceUrl(audioUrl);
    setStatus("confirm");
  }, [snapshot.customers]);

  useEffect(() => {
    if (status !== "confirm" || !draft) return;
    const language = snapshot.shop.language;
    const text = kind === "payment"
      ? `${customerName} don pay ${amount || "the amount"} naira. Check am before you save.`
      : `I don write am. ${customerName}, ${entryItems}, ${amount || "no amount yet"} naira, ${dueDate}. Check am before you save.`;
    void speakText(text, language);
    return () => stopSpeaking();
    // Read back only when a new draft reaches the confirmation sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, draft]);

  async function processAudio(blob: Blob, queuedId: string | null = null) {
    setStatus("processing");
    setError("");
    setQueueId(queuedId);
    try {
      const form = new FormData();
      form.append("audio", blob, `voice.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
      form.append("language", snapshot.shop.language);
      form.append("customers", JSON.stringify(snapshot.customers.map(({ id, displayName }) => ({ id, displayName }))));
      const response = await fetch("/api/hear", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "I no hear am well. Type am or try the practice note.");
      const audioUrl = mode === "demo" ? await blobToDataUrl(blob) : null;
      prepareDraft(data as VoiceDraft, audioUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Voice reading no work now. Type the entry instead.");
      setStatus("error");
    }
  }

  async function startRecording() {
    if (status === "listening" || status === "processing") return;
    setError("");
    cancelled.current = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser no get microphone. Type the entry instead.");
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supported = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(
        (mime) => MediaRecorder.isTypeSupported(mime),
      );
      const mediaRecorder = new MediaRecorder(stream.current, supported ? { mimeType: supported } : undefined);
      recorder.current = mediaRecorder;
      chunks.current = [];
      startedAt.current = Date.now();
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      mediaRecorder.onstop = () => {
        stream.current?.getTracks().forEach((track) => track.stop());
        if (maximumTimer.current) clearTimeout(maximumTimer.current);
        if (cancelled.current) return;
        const blob = new Blob(chunks.current, { type: mediaRecorder.mimeType || "audio/webm" });
        if (Date.now() - startedAt.current < 450 || !blob.size) {
          setError("Hold am small and talk the full entry.");
          setStatus("idle");
          return;
        }
        if (!navigator.onLine) {
          const id = `voice_${Date.now()}`;
          void queueVoiceNote({
            id,
            blob,
            mimeType: blob.type,
            createdAt: new Date().toISOString(),
            language: snapshot.shop.language,
            customers: snapshot.customers.map(({ id: customerId, displayName }) => ({ id: customerId, displayName })),
          })
            .then(async () => {
              await refreshPendingVoiceNotes();
              let registered = false;
              if ("serviceWorker" in navigator) {
                try {
                  const existing = await navigator.serviceWorker.getRegistration();
                  const registration = existing || (process.env.NODE_ENV === "production" ? await navigator.serviceWorker.ready : undefined);
                  const background = registration as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } };
                  if (background?.sync) {
                    await background.sync.register("gbese-voice-sync");
                    registered = true;
                  }
                } catch {
                  registered = false;
                }
              }
              setBackgroundSyncReady(registered);
              setStatus("queued");
            })
            .catch(() => {
              setError("Offline storage no work. Keep this page open and try again.");
              setStatus("error");
            });
          return;
        }
        void processAudio(blob);
      };
      mediaRecorder.start(250);
      setStatus("listening");
      maximumTimer.current = setTimeout(() => {
        if (mediaRecorder.state === "recording") mediaRecorder.stop();
      }, 20_000);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Microphone permission no work. Type am instead.");
      setStatus("error");
    }
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function processQueued(automatic = false) {
    const notes = await getQueuedVoiceNotes();
    if (!notes.length) {
      await refreshPendingVoiceNotes();
      setError("No waiting voice note dey again.");
      return;
    }
    if (!navigator.onLine) {
      setError("Network never return. The voice note still dey safe.");
      return;
    }
    if (automatic && window.sessionStorage.getItem("gbese-auto-synced-note") === notes[0].id) return;
    if (automatic) window.sessionStorage.setItem("gbese-auto-synced-note", notes[0].id);
    if (notes[0].processingUntil && notes[0].processingUntil > Date.now()) {
      window.sessionStorage.removeItem("gbese-auto-synced-note");
      setError("This phone dey prepare the voice note already. Check am again in a moment.");
      return;
    }
    setError("");
    if (notes[0].draft) {
      setQueueId(notes[0].id);
      prepareDraft(notes[0].draft, await blobToDataUrl(notes[0].blob));
      return;
    }
    await processAudio(notes[0].blob, notes[0].id);
  }

  async function saveDraft() {
    if (!draft) return;
    const amountKobo = parseNairaInput(amount);
    if (!amountKobo) {
      setError("Put a correct amount, like 1800 or 1,800.");
      return;
    }
    if (!customerName.trim()) {
      setError("Who collect the money or items? Put the person name.");
      return;
    }
    if (kind === "payment" && !customerId) {
      setError("Choose the customer wey pay from your existing book.");
      return;
    }
    if (kind === "debt" && !dueDate) {
      setError("Choose a due date before saving.");
      return;
    }
    setStatus("saving");
    setError("");
    try {
      if (kind === "payment") {
        const result = await recordPayment(customerId!, amountKobo, "cash");
        setPaymentResult(result);
        setStatus("paid");
        playPaymentThud();
        if (queueId) { await removeQueuedVoiceNote(queueId); window.sessionStorage.removeItem("gbese-auto-synced-note"); }
        await refreshPendingVoiceNotes();
        window.setTimeout(close, 1600);
      } else {
        await addEntry({
          customerId,
          customerName,
          customerPhone,
          items: [{ name: entryItems.trim() || "Market items", qty: 1, priceKobo: null }],
          amountKobo,
          dueDate,
          source: "voice",
          transcript: draft.transcript,
          voiceUrl,
        });
        if (queueId) { await removeQueuedVoiceNote(queueId); window.sessionStorage.removeItem("gbese-auto-synced-note"); }
        await refreshPendingVoiceNotes();
        showToast(`I don write am — ${customerName}, ${formatNaira(amountKobo)}.`);
        close();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "E never save. Try again.");
      setStatus("confirm");
    }
  }

  const title = status === "listening" ? "I dey hear you…" : status === "processing" ? "I dey write am…" : status === "confirm" || status === "saving" ? "Check am before e enter book" : status === "paid" ? "Payment don enter" : status === "queued" ? "Voice note dey safe" : "Talk to your book";

  return (
    <>
      <div className="talk-dock">
          <button className="talk-button" data-guide="talk" type="button" onClick={() => { reset(); setOpen(true); }} aria-label="Talk to log a debt or payment">
          <Icon name="mic" width={34} height={34} />
          <span>Talk am</span>
        </button>
        <span className="talk-dock__hint">Debt or payment</span>
      </div>
      <Sheet open={open} onClose={close} title={title} eyebrow={status === "confirm" ? "Nothing saves until you tap the tick" : "Voice → ledger"} preventClose={status === "processing" || status === "saving"}>
        <AnimatePresence mode="wait">
          {status === "idle" || status === "error" ? (
            <motion.div className="voice-start" key="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="voice-example">“Iya Bisi collect two Indomie and Peak milk, ₦1,800, she go pay Friday.”</p>
              {error ? <div className="inline-error" role="alert">{error}</div> : null}
              <button className="record-button" type="button" onClick={() => void startRecording()} aria-label="Start voice recording">
                <Icon name="mic" width={36} height={36} />
                <span>Tap to talk</span>
              </button>
              <p className="microcopy">Tap once to start. Tap again when you finish. Up to 20 seconds.</p>
              <div className="voice-alternatives">
                <button type="button" onClick={() => prepareDraft(parsePracticeVoice(PRACTICE_PHRASE, snapshot.customers))}>
                  <Icon name="play" /> Practice with a sample voice note
                </button>
                <button type="button" onClick={() => setShowTyped((current) => !current)}>Type am instead</button>
              </div>
              {showTyped ? (
                <form className="typed-voice" onSubmit={(event) => { event.preventDefault(); if (typedText.trim()) prepareDraft(parsePracticeVoice(typedText.trim(), snapshot.customers)); }}>
                  <label htmlFor="typed-entry">Wetin happen for shop?</label>
                  <textarea id="typed-entry" value={typedText} onChange={(event) => setTypedText(event.target.value)} placeholder={PRACTICE_PHRASE} rows={3} required />
                  <button className="ink-button" type="submit">Read this entry <Icon name="chevron-right" /></button>
                </form>
              ) : null}
              {pendingVoiceNotes ? <button className="queued-link" type="button" onClick={() => void processQueued()}>Check {pendingVoiceNotes} waiting voice note{pendingVoiceNotes === 1 ? "" : "s"}</button> : null}
              <small className="demo-disclosure">Check the name, items and amount before anything is added to your book.</small>
            </motion.div>
          ) : status === "listening" ? (
            <motion.div className="listening-state" key="listening" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <BiroWave />
              <p>When you finish, tap the button again.</p>
              <button className="record-button is-listening" type="button" onClick={stopRecording} aria-label="Stop voice recording">
                <Icon name="stop" width={32} height={32} /><span>Tap to finish</span>
              </button>
              <button className="text-button" type="button" onClick={close}>Cancel recording</button>
            </motion.div>
          ) : status === "processing" || status === "saving" ? (
            <motion.div className="processing-state" key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="biro-cap" aria-hidden="true" />
              <p>{status === "saving" ? "I dey put am for the right page…" : isOnline ? "I dey hear the name, items, money and due date…" : "I dey arrange am…"}</p>
            </motion.div>
          ) : status === "queued" ? (
            <motion.div className="queued-state" key="queued" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Icon name="wifi-off" width={44} height={44} />
              <h3>You dey offline. Your voice note never loss.</h3>
              <p>{backgroundSyncReady ? "When this phone reconnects, it can prepare the draft in the background. Open your book to check it; nothing enters until you approve it." : "E dey wait for this phone. When you open your book again with network, this phone go prepare a draft for you to check. Nothing enters until you approve am."}</p>
              <button className="ink-button" type="button" onClick={close}>Okay, keep am</button>
            </motion.div>
          ) : status === "paid" && paymentResult ? (
            <motion.div className="voice-paid" key="paid" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <PaymentStamp full={paymentResult.full} label={formatNaira(nairaToKobo(Number(amount)))} />
              <p>{paymentResult.full ? "Balance don clear." : `${formatNaira(paymentResult.balanceKobo)} still remain.`}</p>
            </motion.div>
          ) : draft ? (
            <motion.div className="confirm-entry" key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="intent-switch" aria-label="Entry type">
                <button type="button" className={kind === "debt" ? "is-active" : ""} onClick={() => setKind("debt")}>Collect on credit</button>
                <button type="button" className={kind === "payment" ? "is-active" : ""} onClick={() => setKind("payment")}>Don pay</button>
              </div>
              {draft.question ? <p className="margin-question">{draft.question}</p> : null}
              <div className="confirm-entry__paper">
                <label><span>Customer</span><input list="known-customers" value={customerName} onChange={(event) => { setCustomerName(event.target.value); const match = snapshot.customers.find((item) => item.displayName.toLowerCase() === event.target.value.toLowerCase()); setCustomerId(match?.id ?? null); setCustomerPhone(match?.phone ?? customerPhone); }} /></label>
                <datalist id="known-customers">{snapshot.customers.map((customer) => <option value={customer.displayName} key={customer.id} />)}</datalist>
                <label><span>{kind === "payment" ? "Amount wey dem pay" : "Amount"}</span><div className="money-input"><b>₦</b><input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="1,800" /></div></label>
                {kind === "debt" ? <>
                  <label><span>Items</span><input value={entryItems} onChange={(event) => setEntryItems(event.target.value)} /></label>
                  <label><span>Due date</span><input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
                </> : null}
                {!customerId ? <label><span>WhatsApp number (optional now)</span><input type="tel" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="0803 123 4567" /></label> : null}
              </div>
              {(() => {
                if (kind !== "debt" || !customerId) return null;
                const newKobo = nairaToKobo(Number(amount.replace(/,/g, "")) || 0);
                const warning = creditCheck(snapshot.entries.filter((item) => item.customerId === customerId), snapshot.payments.filter((item) => item.customerId === customerId), newKobo);
                return warning ? <p className="credit-check" role="note"><Icon name="info" width={18} height={18} /><span><b>Credit check.</b> {warning} You fit still save am.</span></p> : null;
              })()}
              <blockquote className="original-transcript">“{draft.transcript}” <span>{draft.confidence === "low" ? "Please check every detail" : "What I heard"}</span></blockquote>
              {error ? <div className="inline-error" role="alert">{error}</div> : null}
              <div className="confirm-actions">
                <button className="text-button" type="button" onClick={() => void speakText(`${customerName}, ${amount} naira`, snapshot.shop.language)}><Icon name="headphones" /> Hear am</button>
                <button className="save-tick" type="button" onClick={() => void saveDraft()}><Icon name="check" width={30} height={30} /><span>{kind === "payment" ? "Save payment" : "Write am for book"}</span></button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </Sheet>
    </>
  );
}
