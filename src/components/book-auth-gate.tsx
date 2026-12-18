"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLedger } from "@/components/ledger-provider";

export function BookAuthGate({ children }: { children: ReactNode }) {
  const { mode, hydrated, refreshRemote } = useLedger();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "signed-out">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hydrated || mode === "demo" || window.sessionStorage.getItem("gbese-app-mode") === "demo") return;
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    async function openBook() {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Session unavailable");
        const data: { authenticated?: boolean } = await response.json();
        if (!active) return;
        if (data.authenticated === false) {
          setStatus("signed-out");
          router.replace("/unlock");
          return;
        }
        if (data.authenticated !== true) throw new Error("Session unavailable");
        await refreshRemote();
        if (active) setStatus("ready");
      } catch {
        if (active) setStatus("error");
      } finally {
        window.clearTimeout(timer);
      }
    }
    void openBook();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [attempt, hydrated, mode, refreshRemote, router]);

  if (mode === "demo" || status === "ready") return children;
  if (status === "error" || status === "signed-out") return (
    <main id="main-content" className="page-loading" role="status">
      <h1>{status === "signed-out" ? "Sign in to open your book" : "Your book could not open"}</h1>
      <p>{status === "signed-out" ? "Enter your phone number and PIN to continue." : "Check your connection and try again. Your saved entries have not been changed."}</p>
      {status === "error" && <button className="ink-button" type="button" onClick={() => { setStatus("loading"); setAttempt((value) => value + 1); }}>Try again</button>}
      <Link className="paper-button" href="/unlock">Sign in</Link>
    </main>
  );
  return <main id="main-content" className="page-loading" role="status"><span /> Opening your book…</main>;
}
