"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLedger } from "@/components/ledger-provider";

export function BookAuthGate({ children }: { children: ReactNode }) {
  const { mode } = useLedger();
  const router = useRouter();
  const [allowed, setAllowed] = useState(mode === "demo");
  useEffect(() => {
    if (mode === "demo") return;
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store" }).then((response) => response.json()).then((data) => {
      if (!active) return;
      if (data.authenticated) setAllowed(true);
      else router.replace("/unlock");
    }).catch(() => { if (active) router.replace("/unlock"); });
    return () => { active = false; };
  }, [mode, router]);
  return allowed ? children : <div className="page-loading"><span /> Opening your book…</div>;
}
