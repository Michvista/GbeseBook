"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const tips = [
  { title: "Start with the yellow button", text: "Tap it and say who collect what, how much, and when dem go pay. Check the draft before you save am.", route: "/book", target: "[data-guide='talk']" },
  { title: "See who still dey owe", text: "The people with unpaid balance dey for this page. Tap any name to check their own book page.", route: "/book", target: "[data-guide='ledger']" },
  { title: "Keep every shop book separate", text: "Add another kiosk or switch books here. Customers and totals stay inside their own shop book.", route: "/book/shops", target: "[data-guide='shops']" },
  { title: "Bring an old page inside", text: "Take a clear photo, review every line, then choose which entries to save.", route: "/book/scan", target: "[data-guide='scan']" },
];

export function GuideCharacter() {
  const pathname = usePathname();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (!pathname.startsWith("/book")) return;
    const alreadyDismissed = sessionStorage.getItem("gbese-guide-dismissed") === "1";
    const timer = window.setTimeout(() => {
      setDismissed(alreadyDismissed);
      setVisible(!alreadyDismissed);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  useEffect(() => {
    if (!visible) return;
    const tip = tips[step];
    if (pathname !== tip.route) return;
    const timer = window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(tip.target);
      target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      target?.setAttribute("data-guide-spotlight", "true");
    }, 180);
    return () => { window.clearTimeout(timer); document.querySelector("[data-guide-spotlight='true']")?.removeAttribute("data-guide-spotlight"); };
  }, [pathname, step, visible]);

  if (!pathname.startsWith("/book")) return null;
  if (!visible) return dismissed ? <aside className="guide-buddy guide-buddy--launcher" aria-label="Tolu, your Gbese Book guide">
    <button className="guide-buddy__launcher" type="button" onClick={() => { setStep(0); setDismissed(false); setVisible(true); }} aria-label="Open Tolu’s guide">
      <span className="guide-buddy__launcher-character" aria-hidden="true"><Buddy /></span><span>Guide</span>
    </button>
  </aside> : null;
  const tip = tips[step];
  function advance() {
    if (step >= tips.length - 1) {
      sessionStorage.setItem("gbese-guide-dismissed", "1");
      setVisible(false);
      setDismissed(true);
      return;
    }
    const next = step + 1;
    setStep(next);
    if (pathname !== tips[next].route) router.push(tips[next].route);
  }
  function dismiss() {
    sessionStorage.setItem("gbese-guide-dismissed", "1");
    setVisible(false);
    setDismissed(true);
  }
  return <aside className="guide-buddy" aria-label="Tolu, your Gbese Book guide">
    <section className="guide-buddy__note" role="dialog" aria-live="polite" aria-label="Your guide" aria-describedby="guide-step-copy">
      <div className="guide-buddy__character" aria-hidden="true"><Buddy /></div>
      <button className="guide-buddy__close" type="button" onClick={dismiss} aria-label="Close guide">×</button>
      <div className="guide-buddy__copy">
        <small>MEET TOLU · STEP {step + 1} OF {tips.length}</small>
        <strong>{tip.title}</strong>
        <p id="guide-step-copy">{tip.text}</p>
        <button className="ink-button" type="button" onClick={advance}>{step === tips.length - 1 ? "All clear" : "Show me"}</button>
      </div>
    </section>
  </aside>;
}

function Buddy() {
  return <svg viewBox="0 0 70 92"><path d="M23 57 15 71m32-14 9 14" fill="none" stroke="#151515" strokeWidth="6" strokeLinecap="round"/><path d="m24 53-8 7-7-8m38 1 10-8 5-10" fill="none" stroke="#151515" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="m26 51 19 1 4 21H21Z" fill="#1f3a93" stroke="#151515" strokeWidth="3" strokeLinejoin="round"/><path d="m27 70-2 13m17-12 2 12" fill="none" stroke="#151515" strokeWidth="5" strokeLinecap="round"/><path d="m20 84 9 0m10 0 9 0" fill="none" stroke="#151515" strokeWidth="5" strokeLinecap="round"/><path d="M17 25 10 7l19 9h12l18-9-6 22c5 16-3 27-19 27S10 47 17 25Z" fill="#f2b705" stroke="#151515" strokeWidth="3"/><circle cx="26" cy="33" r="3" fill="#151515"/><circle cx="42" cy="33" r="3" fill="#151515"/><path d="M27 43q7 6 14 0" fill="none" stroke="#151515" strokeWidth="3" strokeLinecap="round"/><path d="M31 3q3-5 6 0" fill="none" stroke="#d9473b" strokeWidth="3" strokeLinecap="round"/></svg>;
}
