"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { Sheet } from "@/components/sheet";
import { formatNaira, friendlyDay, itemsLabel, makeReminderMessage, reminderCooldown } from "@/lib/domain";
import type { CustomerLedger, Language, Tone } from "@/lib/types";

export function ReminderSheet({ ledger, open, onClose }: { ledger: CustomerLedger; open: boolean; onClose: () => void }) {
  const { snapshot, createReminder, showToast } = useLedger();
  const [tone, setTone] = useState<Tone>("soft");
  const [language, setLanguage] = useState<Language>(ledger.customer.language);
  const [lateApproved, setLateApproved] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const cooldown = reminderCooldown(ledger.lastReminderAt);
  const hour = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Lagos", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const late = hour >= 20 || hour < 8;
  const latestEntry = ledger.entries[0];
  const preview = useMemo(() => makeReminderMessage(language, tone, {
    name: ledger.customer.displayName,
    shop: snapshot.shop.shopName,
    items: latestEntry ? itemsLabel(latestEntry) : "your items",
    day: latestEntry ? friendlyDay(latestEntry.createdAt.slice(0, 10)) : "recently",
    balance: formatNaira(ledger.balanceKobo),
    link: `${typeof window === "undefined" ? "" : window.location.origin}/r/…`,
  }), [language, latestEntry, ledger.balanceKobo, ledger.customer.displayName, snapshot.shop.shopName, tone]);

  async function send() {
    setSending(true);
    setError("");
    try {
      const result = await createReminder(ledger.customer.id, tone, language);
      window.location.assign(result.whatsappUrl);
      // On phones WhatsApp opens as another app and this page stays open behind
      // it. Close the sheet so the owner is not stuck on a spinner when she
      // comes back, and say plainly that sending is still her step.
      window.setTimeout(() => {
        setSending(false);
        showToast("WhatsApp don open with the message. Press Send there; we no go claim say e deliver.");
        onClose();
      }, 1200);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "WhatsApp never open. Try again.");
      setSending(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Remind ${ledger.customer.displayName}`} eyebrow={`${formatNaira(ledger.balanceKobo)} balance`} preventClose={sending}>
      <div className="reminder-controls">
        <fieldset className="tone-switch">
          <legend>How you wan talk am?</legend>
          {(["soft", "normal", "firm"] as Tone[]).map((item) => (
            <label key={item}><input type="radio" name="tone" checked={tone === item} onChange={() => setTone(item)} /><span>{item === "soft" ? "Soft" : item === "normal" ? "Normal" : "Firm"}</span></label>
          ))}
        </fieldset>
        <label className="field"><span>Customer language</span><select value={language} onChange={(event) => setLanguage(event.target.value as Language)}><option value="pcm">Pidgin</option><option value="yo">Yorùbá</option><option value="ha">Hausa</option><option value="ig">Igbo</option><option value="en">English</option></select></label>
        <div className="message-preview">
          <span>Message preview</span>
          <p>{preview}</p>
          <small>Greet first. Name the items. No threat. Thank them last. The private receipt link is made when you open WhatsApp.</small>
        </div>
        {!cooldown.allowed ? <div className="cooldown-note"><Icon name="calendar" /><p><strong>No need to chase am again yet.</strong>{cooldown.label}. One reminder every 3 days.</p></div> : null}
        {late ? <label className="late-note"><input type="checkbox" checked={lateApproved} onChange={(event) => setLateApproved(event.target.checked)} /><span><strong>E don late for Lagos.</strong>Send am tomorrow morning if e fit wait. Tick here to open WhatsApp now anyway.</span></label> : null}
        {error ? <div className="inline-error" role="alert">{error}</div> : null}
        <button className="ink-button ink-button--full whatsapp-button" type="button" disabled={!cooldown.allowed || (late && !lateApproved) || sending || ledger.balanceKobo === 0} onClick={() => void send()}>
          {sending ? "I dey open WhatsApp…" : "Open WhatsApp"}<Icon name="send" />
        </button>
        <p className="microcopy">WhatsApp go open with the message ready. You still need to press Send there; we no go claim say e don deliver.</p>
      </div>
    </Sheet>
  );
}
