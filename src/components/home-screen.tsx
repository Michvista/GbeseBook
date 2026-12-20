"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { OdometerTotal } from "@/components/odometer-total";
import { VoiceFlow } from "@/components/voice-flow";
import { buildCustomerLedgers, collectedRecently, formatNaira, friendlyDay, itemsLabel, outstandingTotal } from "@/lib/domain";
import { shopStatement } from "@/lib/credit";
import type { CustomerLedger } from "@/lib/types";

function RecordNote() {
  const { snapshot } = useLedger();
  const statement = useMemo(() => shopStatement(snapshot), [snapshot]);
  if (!statement.entries) return null;
  return (
    <Link href="/book/report" className="record-note" data-guide="report">
      <span className="record-note__label">Your credit record</span>
      <strong>{Math.round(statement.repaidShare * 100)}% repaid</strong>
      <span>{formatNaira(statement.givenKobo)} credit given in {statement.days} days. Show am to a lender or your cooperative.</span>
      <b>See your record <Icon name="chevron-right" /></b>
    </Link>
  );
}

function OverdueCircle() {
  return (
    <svg className="overdue-circle" viewBox="0 0 130 54" preserveAspectRatio="none" aria-hidden="true">
      <motion.path
        d="M7 28C4 9 113 0 125 20c12 25-90 37-115 22C-2 32 23 8 72 6"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.65, ease: "easeOut" }}
      />
    </svg>
  );
}

function CustomerRow({ ledger, guide = false }: { ledger: CustomerLedger; guide?: boolean }) {
  const reduceMotion = useReducedMotion();
  const latestEntry = ledger.entries[0];
  const { customer, balanceKobo, daysOverdue } = ledger;
  return (
    <motion.li layout={!reduceMotion} transition={{ type: "spring", stiffness: 350, damping: 32 }}>
      <Link href={`/book/customer/${customer.id}`} data-guide={guide ? "customer-link" : undefined} className={`ledger-row ${balanceKobo === 0 ? "is-paid" : ""}`}>
        <div className="ledger-row__name">
          <strong>{customer.displayName}</strong>
          <span>{latestEntry ? itemsLabel(latestEntry) : "No entry yet"}</span>
        </div>
        <div className="ledger-row__due">
          {balanceKobo === 0 ? <span className="paid-note">DON PAY</span> : daysOverdue > 0 ? (
            <span>{daysOverdue} day{daysOverdue === 1 ? "" : "s"} late</span>
          ) : <span>{ledger.oldestDueDate ? `Due ${friendlyDay(ledger.oldestDueDate)}` : "No due date"}</span>}
          <div className="ledger-row__amount">
            <strong>{formatNaira(balanceKobo)}</strong>
            {daysOverdue > 0 && balanceKobo > 0 ? <OverdueCircle /> : null}
          </div>
        </div>
        <Icon name="chevron-right" className="ledger-row__chevron" />
      </Link>
    </motion.li>
  );
}

export function HomeScreen() {
  const { snapshot, hydrated } = useLedger();
  const ledgers = useMemo(() => buildCustomerLedgers(snapshot), [snapshot]);
  const total = outstandingTotal(snapshot);
  const overdueCount = ledgers.filter((ledger) => ledger.balanceKobo > 0 && ledger.daysOverdue > 0).length;
  const agentDrafts = snapshot.agentRuns.filter((run) => run.status === "draft");
  const openDisputes = snapshot.disputes.filter((dispute) => dispute.status === "open");
  const collected = collectedRecently(snapshot);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "late" | "paid">("all");
  const lateCount = ledgers.filter((ledger) => ledger.balanceKobo > 0 && ledger.daysOverdue > 0).length;
  const paidCount = ledgers.filter((ledger) => ledger.balanceKobo === 0).length;
  const needle = query.trim().toLowerCase();
  const visible = ledgers.filter((ledger) => {
    if (filter === "late" && !(ledger.balanceKobo > 0 && ledger.daysOverdue > 0)) return false;
    if (filter === "paid" && ledger.balanceKobo !== 0) return false;
    if (!needle) return true;
    return ledger.customer.displayName.toLowerCase().includes(needle) || ledger.entries.some((entry) => itemsLabel(entry).toLowerCase().includes(needle));
  });

  if (!hydrated) return <div className="page-loading"><span /> Opening your book…</div>;

  return (
    <div className="home-page">
      <section className="home-total">
        <div className="home-total__heading">
          <div>
            <p>People owe you</p>
            <OdometerTotal amountKobo={total} />
          </div>
          <span className="page-number">01</span>
        </div>
        <div className="home-total__foot">
          <span className={overdueCount ? "overdue-copy" : "paid-copy"}>
            {overdueCount ? `${overdueCount} don pass their day` : "Nobody don pass their day"}
          </span>
          <span>{ledgers.filter((ledger) => ledger.balanceKobo > 0).length} open pages</span>
        </div>
      </section>

      <section className="collected-strip" aria-label="Money collected this week">
        <Icon name="trend" width={20} height={20} />
        {collected.kobo ? (
          <p><strong>{formatNaira(collected.kobo)}</strong> don come back this week from {collected.customers} {collected.customers === 1 ? "person" : "people"}.</p>
        ) : (
          <p>No payment this week yet. Today&apos;s reminders fit change am.</p>
        )}
      </section>

      {openDisputes.length ? (
        <Link className="dispute-banner" href={`/book/customer/${openDisputes[0].customerId}`}>
          <span>“This no correct”</span>
          <p>{openDisputes.length} customer dispute{openDisputes.length === 1 ? "" : "s"} need your eye. Check the original note.</p>
          <Icon name="chevron-right" />
        </Link>
      ) : null}

      <div className="home-grid">
        <section className="ledger-page" data-guide="ledger" aria-labelledby="who-owe-title">
          <div className="section-heading">
            <h2 id="who-owe-title">Who owe me</h2>
            <span>Most overdue first</span>
          </div>
          {ledgers.length > 3 ? (
            <div className="ledger-tools">
              <label className="ledger-search">
                <Icon name="search" width={18} height={18} />
                <span className="sr-only">Find a customer</span>
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find name or item" />
              </label>
              <div className="ledger-filter" role="group" aria-label="Show customers">
                {([["all", `All ${ledgers.length}`], ["late", `Late ${lateCount}`], ["paid", `Paid ${paidCount}`]] as const).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
                ))}
              </div>
            </div>
          ) : null}
          {ledgers.length ? (
            visible.length ? (
              <motion.ul className="ledger-list" layout>
                {visible.map((ledger, index) => <CustomerRow key={ledger.customer.id} ledger={ledger} guide={index === 0 && filter === "all" && !needle} />)}
              </motion.ul>
            ) : (
              <p className="ledger-none" role="status">Nobody match &ldquo;{query || filter}&rdquo;. <button type="button" className="text-button" onClick={() => { setQuery(""); setFilter("all"); }}>Show everybody</button></p>
            )
          ) : (
            <div className="empty-ledger">
              <p>Your book dey empty.</p>
              <span>Tap the yellow button, talk am.</span>
              <svg viewBox="0 0 110 100" aria-hidden="true"><path d="M15 8c5 42 15 61 65 70m-19-2 20 3-4-20" /></svg>
            </div>
          )}
        </section>

        <div className="home-side">
        <aside className="today-note">
          <span className="today-note__tape" aria-hidden="true" />
          <p className="today-note__label">Today for your book</p>
          <div className="today-note__icon"><Icon name="sparkles" /></div>
          <h2>{agentDrafts.length ? `${agentDrafts.length} reminder${agentDrafts.length === 1 ? "" : "s"} ready` : "Nothing to chase"}</h2>
          <p>{agentDrafts.length ? "I don check who due, their history and the right tone. Na you go approve each one." : "I go check due dates and prepare reminders here. Nothing dey send by itself."}</p>
          <Link href="/book/agent">Check today&apos;s plan <Icon name="chevron-right" /></Link>
          <small><Icon name="check" width={14} height={14} /> Human approval always on</small>
        </aside>
        <RecordNote />
        </div>
      </div>
      <VoiceFlow />
    </div>
  );
}
