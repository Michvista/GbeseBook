"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLedger } from "@/components/ledger-provider";
import { Icon } from "@/components/icons";
import type { Language } from "@/lib/types";

export default function CoverPage() {
  const router = useRouter();
  const { createBook, snapshot, mode, enterDemo, leaveDemo } = useLedger();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    ownerName: "",
    shopName: "",
    phone: "",
    pin: "",
    language: "pcm" as Language,
  });

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function openBook(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!/^\d{4}$/.test(form.pin)) {
      setError("Choose any 4 numbers for your PIN.");
      return;
    }
    try {
      await createBook(form);
      setOpening(true);
      const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480;
      window.setTimeout(() => router.push(mode === "remote" ? "/book" : "/unlock"), delay);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The book never open. Try again.");
    }
  }

  return (
    <main id="main-content" className="cover-scene">
      <Link href="/" className="cover-back">← Gbese Book</Link>
      <div className="cover-story" aria-hidden="true">
        <p>“Abeg, I go pay Friday.”</p>
        <svg viewBox="0 0 180 70"><path d="M4 10c50 4 91 11 137 43m-17-3 18 5-5-18" /></svg>
        <span>Every shop get one.</span>
      </div>
      <section className={`exercise-cover ${opening ? "is-opening" : ""}`} aria-label="Open your Gbese Book">
        <div className="exercise-cover__binding" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => <i key={index} />)}
        </div>
        <div className="cover-topline">
          <span>Gbese Book</span>
          <span>NO. 001</span>
        </div>
        <div className="cover-title">
          <p>YOUR BOOK REMEMBERS</p>
          <h1>GBESE<br />BOOK</h1>
          <span>Talk am. Write am. Collect am.</span>
        </div>
        <form className="cover-label" onSubmit={openBook}>
          <label>
            <span>NAME:</span>
            <input value={form.ownerName} onChange={(event) => update("ownerName", event.target.value)} placeholder="Mama Tolu" autoComplete="name" required maxLength={60} />
          </label>
          <label>
            <span>SHOP:</span>
            <input value={form.shopName} onChange={(event) => update("shopName", event.target.value)} placeholder="Mama Tolu Provisions" autoComplete="organization" required maxLength={80} />
          </label>
          <label>
            <span>PHONE:</span>
            <input value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="0803 123 4567" type="tel" autoComplete="tel" required />
          </label>
          <label>
            <span>4-DIGIT PIN:</span>
            <input value={form.pin} onChange={(event) => update("pin", event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" type="password" inputMode="numeric" autoComplete="new-password" required />
          </label>
          <fieldset className="cover-languages">
            <legend>Language wey you like</legend>
            {(["pcm", "yo", "ha", "ig", "en"] as Language[]).map((language) => (
              <label key={language}>
                <input type="radio" name="language" value={language} checked={form.language === language} onChange={() => update("language", language)} />
                <span>{language === "pcm" ? "Pidgin" : language === "yo" ? "Yorùbá" : language === "ha" ? "Hausa" : language === "ig" ? "Igbo" : "English"}</span>
              </label>
            ))}
          </fieldset>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <button className="ink-button ink-button--full" type="submit" disabled={opening}>
            {opening ? "Opening your book…" : "Open book"}<Icon name="chevron-right" />
          </button>
        </form>
        <div className="cover-footer">TEAM WIN <span>•</span> ZURA HACK 2026</div>
      </section>
      <aside className="demo-pass">
        <span className="demo-pass__tape" aria-hidden="true" />
        <p>No need to start from empty page.</p>
        <button type="button" onClick={() => { enterDemo(); router.push("/book"); }}>Try {snapshot.shop.ownerName || "Mama Tolu"}&apos;s demo book</button>
        <small>Demo PIN: 1234 · synthetic customer data</small>
      </aside>
      <Link className="cover-signin" href="/unlock" onClick={leaveDemo}>Already have a book? <strong>Sign in</strong></Link>
    </main>
  );
}
