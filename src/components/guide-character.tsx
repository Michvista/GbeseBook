"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLedger } from "@/components/ledger-provider";
import { guideWords } from "@/lib/guide-language";
import styles from "./guide.module.css";

const steps = [
  { route: "/book", target: '[data-guide="talk"]' },
  { route: "/book", target: '[data-guide="ledger"]' },
  { route: "/book/agent", target: '[data-guide="today"]' },
  { route: "/book/shops", target: '[data-guide="shops"]' },
  { route: "/book/scan", target: '[data-guide="scan"]' },
];

export function GuideCharacter() {
  const pathname = usePathname();
  const router = useRouter();
  const { snapshot } = useLedger();
  const words = guideWords[snapshot.shop.language];
  const panel = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [state, setState] = useState<"hidden" | "open" | "closed">("hidden");

  useEffect(() => {
    if (!pathname.startsWith("/book")) return;
    const timer = window.setTimeout(() => {
      setState(sessionStorage.getItem("gbese-guide-dismissed") === "1" ? "closed" : "open");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  // Reserve room for the open panel so it pushes the page down instead of
  // covering the header and the big total.
  const panelShowing = state === "open" && pathname === steps[step].route;
  useEffect(() => {
    const root = document.documentElement;
    if (!panelShowing || !panel.current) {
      root.style.removeProperty("--guide-space");
      return;
    }
    const element = panel.current;
    const measure = () => {
      if (window.innerWidth > 700) {
        root.style.removeProperty("--guide-space");
        return;
      }
      const header = document.querySelector(".book-header")?.getBoundingClientRect().bottom ?? 0;
      root.style.setProperty("--guide-space", `${Math.max(0, element.getBoundingClientRect().bottom - header + 8)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--guide-space");
    };
  }, [panelShowing, step]);

  useEffect(() => {
    if (state !== "open" || !pathname.startsWith("/book")) return;
    const current = steps[step];
    if (pathname !== current.route) return;
    const timer = window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(current.target);
      if (!target) return;
      target.setAttribute("data-walk-highlight", "true");
      const rect = target.getBoundingClientRect();
      const panelBottom = panel.current?.getBoundingClientRect().bottom ?? 0;
      const fixed = !!target.closest(".book-nav, .talk-dock");
      if (!fixed && (rect.top < panelBottom + 16 || rect.top > window.innerHeight - 100)) {
        window.scrollBy({ top: rect.top - panelBottom - 24, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      document.querySelector('[data-walk-highlight="true"]')?.removeAttribute("data-walk-highlight");
    };
  }, [pathname, state, step]);

  if (!pathname.startsWith("/book") || state === "hidden") return null;
  function close() {
    sessionStorage.setItem("gbese-guide-dismissed", "1");
    setState("closed");
  }
  function goTo(index: number) {
    setStep(index);
    if (pathname !== steps[index].route) router.push(steps[index].route);
  }
  function reopen() {
    sessionStorage.removeItem("gbese-guide-dismissed");
    if (state === "open") {
      router.push(steps[step].route);
      return;
    }
    setStep(0);
    setState("open");
    if (pathname !== "/book") router.push("/book");
  }
  // Off the page the current step points at (a customer page, say), fold the
  // guide into its launcher so it never sits over content it is not about.
  if (state === "closed" || pathname !== steps[step].route) return (
    <button type="button" className={styles.launcher} onClick={reopen} aria-label={snapshot.shop.language === "pcm" || snapshot.shop.language === "en" ? "Open Tolu’s guide" : words.name}>
      <span aria-hidden="true"><Tolu /></span> {words.guide}
    </button>
  );
  const current = words.steps[step];
  return (
    <aside ref={panel} className={styles.panel} role="dialog" aria-label={snapshot.shop.language === "pcm" || snapshot.shop.language === "en" ? "Your guide" : words.name} aria-describedby="walk-copy">
      <div className={styles.portrait} aria-hidden="true"><Tolu /></div>
      <div className={styles.content}>
        <div className={styles.meta}>{words.name} <span>{step + 1} / {steps.length}</span></div>
        <strong>{current.title}</strong>
        <p id="walk-copy" aria-live="polite">{current.text}</p>
        <div className={styles.progress} aria-hidden="true">{words.steps.map((item, index) => <i key={item.title} data-active={index <= step} />)}</div>
        <div className={styles.actions}>
          {step > 0 && <button type="button" className={styles.back} onClick={() => goTo(step - 1)}>{words.back}</button>}
          <button type="button" className={styles.next} onClick={() => step === steps.length - 1 ? close() : goTo(step + 1)}>
            {step === steps.length - 1 ? words.finish : words.next}
          </button>
        </div>
      </div>
      <button className={styles.close} type="button" onClick={close} aria-label={words.close}>×</button>
    </aside>
  );
}

function Tolu() {
  return <svg viewBox="0 0 80 100" fill="none" aria-hidden="true">
    <path d="M14 94c2-19 10-29 26-29s25 10 27 29" fill="#31539b" stroke="#23211e" strokeWidth="3" strokeLinejoin="round"/>
    <path d="m27 70 13 13 13-13M40 83v11" stroke="#f5e8c9" strokeWidth="3" strokeLinecap="round"/>
    <path d="M31 61v10q9 9 18 0V60" fill="#a65e3e" stroke="#23211e" strokeWidth="3"/>
    <path d="M20 37c-4-22 8-31 23-31 18 0 27 12 22 32l-5 15H24Z" fill="#29211e" stroke="#23211e" strokeWidth="3"/>
    <path d="M24 35c0-14 7-22 18-22 12 0 19 9 19 23v10c0 14-9 23-20 23S23 59 23 46Z" fill="#b9714c" stroke="#23211e" strokeWidth="3"/>
    <path d="M23 32q10-2 17-15 7 13 20 16l2-10Q53 6 39 9 24 10 20 24Z" fill="#29211e"/>
    <path d="M29 39q4-3 8 0m9 0q4-3 8 0" stroke="#33231c" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="33" cy="43" r="2" fill="#23211e"/><circle cx="50" cy="43" r="2" fill="#23211e"/>
    <path d="M34 53q7 7 15-1" stroke="#522b20" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="m48 83 17-4 5 13-18 4Z" fill="#f5e8c9" stroke="#23211e" strokeWidth="2.5"/>
    <path d="m54 86 9-2m-7 6 9-2" stroke="#31539b" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>;
}
