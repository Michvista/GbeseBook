"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";

export function BookNav() {
  const pathname = usePathname();
  const { snapshot, updateShop, isOnline, pendingVoiceNotes } = useLedger();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const nav = [
    { href: "/book", label: "Who owe me", icon: "book" as const },
    { href: "/book/agent", label: "Today", icon: "sparkles" as const },
    { href: "/book/shops", label: "Shops", icon: "wallet" as const },
    { href: "/book/scan", label: "Scan book", icon: "scan" as const },
  ];
  return (
    <>
      <header className="book-header">
        <Link className="book-brand" href="/book" aria-label="Gbese Book home">
          <span className="book-brand__mark" aria-hidden="true"><NotebookMark /></span>
          <span>
            <strong>{snapshot.shop.shopName}</strong>
            <small>{snapshot.shop.ownerName}&apos;s book</small>
          </span>
        </Link>
        <div className="book-header__tools">
          {!isOnline ? <span className="network-badge"><Icon name="wifi-off" width={15} height={15} /> Offline</span> : null}
          {pendingVoiceNotes ? <span className="waiting-badge">{pendingVoiceNotes} waiting</span> : null}
          <label className="language-select">
            <span className="sr-only">Book language</span>
            <select
              value={snapshot.shop.language}
              onChange={(event) => updateShop({ language: event.target.value as typeof snapshot.shop.language })}
            >
              <option value="pcm">Pidgin</option>
              <option value="yo">Yorùbá</option>
              <option value="ha">Hausa</option>
              <option value="ig">Igbo</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </header>
      {mounted ? createPortal(<nav className="book-nav" aria-label="Book pages">
        {nav.map((item) => {
          const active = pathname === item.href;
          return (
          <Link key={item.href} href={item.href} data-guide={item.href === "/book/shops" ? "shops" : item.href === "/book/scan" ? "scan" : item.href === "/book/agent" ? "today" : undefined} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.href === "/book/agent" && snapshot.agentRuns.some((run) => run.status === "draft") ? (
                <b aria-label={`${snapshot.agentRuns.filter((run) => run.status === "draft").length} draft reminders`}>
                  {snapshot.agentRuns.filter((run) => run.status === "draft").length}
                </b>
              ) : null}
            </Link>
          );
        })}
      </nav>, document.body) : null}
    </>
  );
}

function NotebookMark() {
  return <svg viewBox="0 0 36 36" role="presentation"><path d="M9 5h20v26H9z" fill="#fffdf5" stroke="currentColor" strokeWidth="2"/><path d="M14 6v24M17 13h9M17 18h9M17 23h7" fill="none" stroke="#1f3a93" strokeWidth="1.8" strokeLinecap="round"/><path d="M6 8h3m-3 6h3m-3 6h3m-3 6h3" stroke="#d9473b" strokeWidth="2" strokeLinecap="round"/></svg>;
}
