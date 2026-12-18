"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { DEMO_PHONE, DEMO_PIN } from "@/lib/demo";
import { normaliseNigerianPhone } from "@/lib/domain";

export default function UnlockPage() {
  const router = useRouter();
  const { unlock, snapshot, mode, enterDemo } = useLedger();
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState(mode === "remote" ? "" : snapshot.shop.phone || DEMO_PHONE);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [shake, setShake] = useState(false);

  const checkPin = useCallback(async (value: string) => {
    setChecking(true);
    if (mode === "remote" && normaliseNigerianPhone(phone) === normaliseNigerianPhone(DEMO_PHONE) && value === DEMO_PIN) {
      enterDemo();
      router.replace("/book");
      return;
    }
    let valid = false;
    try {
      valid = await unlock(phone, value);
    } catch {
      setChecking(false);
      setError("The book could not open. Check your connection, then try again.");
      return;
    }
    if (valid) {
      router.replace("/book");
      return;
    }
    setChecking(false);
    setError("That PIN no correct. Try again.");
    setShake(true);
    window.setTimeout(() => { setPin(""); setShake(false); }, 420);
  }, [enterDemo, mode, phone, router, unlock]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, button")) return;
      if (/^\d$/.test(event.key)) setPin((current) => `${current}${event.key}`.slice(0, 4));
      if (event.key === "Backspace") setPin((current) => current.slice(0, -1));
      if (event.key === "Enter" && pin.length === 4) void checkPin(pin);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [checkPin, pin]);

  function press(value: string) {
    setError("");
    if (value === "back") setPin((current) => current.slice(0, -1));
    else if (value === "clear") setPin("");
    else setPin((current) => `${current}${value}`.slice(0, 4));
  }

  return (
    <main id="main-content" className="unlock-page">
      <Link href="/" className="back-link"><Icon name="arrow-left" /> Back to cover</Link>
      <section className="pin-card">
        <div className="pin-card__label">WELCOME BACK</div>
        <h1>{mode === "remote" ? "Sign in to your book" : snapshot.shop.ownerName || "Shop owner"}</h1>
        <p>Put your 4-digit PIN to open the book.</p>
        {mode === "remote" ? (
          <label className="field"><span>Phone number</span><input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" /></label>
        ) : null}
        <div className={`pin-dots ${shake ? "is-wrong" : ""}`} aria-label={`${pin.length} of 4 PIN digits entered`}>
          {[0, 1, 2, 3].map((index) => <i className={index < pin.length ? "is-filled" : ""} key={index} />)}
        </div>
        <p className="pin-status" aria-live="polite">{error || (checking ? "Checking…" : "Your book dey safe.")}</p>
        <div className="pin-pad" aria-label="PIN keypad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"].map((key) => (
            <button key={key} type="button" onClick={() => press(key)} aria-label={key === "back" ? "Delete last digit" : key === "clear" ? "Clear PIN" : `Digit ${key}`} disabled={checking}>
              {key === "back" ? "⌫" : key === "clear" ? "C" : key}
            </button>
          ))}
        </div>
        <button className="ink-button ink-button--full" type="button" onClick={() => void checkPin(pin)} disabled={checking || pin.length !== 4}>{checking ? "Opening your book…" : "Open my book"}<Icon name="chevron-right" /></button>
        {mode === "demo" ? (
          <button className="demo-pin" type="button" onClick={() => { setPhone(DEMO_PHONE); setPin(DEMO_PIN); }}>
            Use demo PIN <strong>{DEMO_PIN}</strong>
          </button>
        ) : null}
        {mode === "remote" ? (
          <button className="demo-pin" type="button" onClick={() => { enterDemo(); router.replace("/book"); }}>
            Open Mama Tolu&apos;s sample book <strong>Demo only · PIN 1234</strong>
          </button>
        ) : null}
      </section>
    </main>
  );
}
