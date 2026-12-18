"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { ReminderSheet } from "@/components/reminder-sheet";
import { SummaryVoiceNote } from "@/components/summary-voice-note";
import { weeklySummaryText } from "@/lib/guide-language";
import { buildCustomerLedgers, currentTimeMillis, formatNaira } from "@/lib/domain";
import { speakText } from "@/lib/speech";
import type { CustomerLedger } from "@/lib/types";

export function AgentScreen() {
  const { snapshot, runAgent, dismissAgentRun, mode, showToast } = useLedger();
  const [running, setRunning] = useState(false);
  const [selected, setSelected] = useState<CustomerLedger | null>(null);
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [weeklyPaidCount, setWeeklyPaidCount] = useState<number | null>(null);
  const [weeklyPaidAmount, setWeeklyPaidAmount] = useState<number | null>(null);
  const ledgers = useMemo(() => buildCustomerLedgers(snapshot), [snapshot]);
  const drafts = snapshot.agentRuns.filter((run) => run.decision === "remind" && run.status === "draft");
  const skipped = snapshot.agentRuns.filter((run) => run.decision === "skip" || run.status === "dismissed");
  const peopleOwing = ledgers.filter((ledger) => ledger.balanceKobo > 0).length;
  const totalOwed = ledgers.reduce((sum, ledger) => sum + ledger.balanceKobo, 0);
  const weekStart = currentTimeMillis() - 7 * 24 * 60 * 60 * 1000;
  const weeklyPayments = snapshot.payments.filter((payment) => payment.shopId === snapshot.shop.id && new Date(payment.createdAt).getTime() >= weekStart);
  const weeklyTotal = weeklyPayments.reduce((sum, payment) => sum + payment.amountKobo, 0);
  const summaryText = weeklySummaryText(snapshot.shop.language, peopleOwing, totalOwed, weeklyPayments.length, weeklyTotal);

  async function playWeeklySummary() {
    const weekStart = currentTimeMillis() - 7 * 24 * 60 * 60 * 1000;
    const paidThisWeek = snapshot.payments.filter((payment) => payment.shopId === snapshot.shop.id && new Date(payment.createdAt).getTime() >= weekStart);
    const paidAmount = paidThisWeek.reduce((sum, payment) => sum + payment.amountKobo, 0);
    setWeeklyPaidCount(paidThisWeek.length);
    setWeeklyPaidAmount(paidAmount);
    setSpeaking(true);
    try { await speakText(summaryText, snapshot.shop.language); }
    finally { setSpeaking(false); }
  }

  async function run() {
    setRunning(true);
    setError("");
    try {
      const plan = await runAgent();
      const ready = plan.filter((item) => item.decision === "remind" && item.status === "draft").length;
      showToast(ready ? `${ready} reminder${ready === 1 ? "" : "s"} ready. Review each one before WhatsApp opens.` : "Nobody needs a reminder today. No message was sent.", "success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Agent no fit run now. Try again.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="agent-page">
      <header className="agent-heading">
        <div><p>Today</p><h1>Make we collect am.</h1></div>
        <span className="agent-heading__sun" aria-hidden="true">☀</span>
      </header>
      <section className="agent-method">
        <Icon name="sparkles" />
        <p>I don check <strong>due dates, payment history and your last reminders.</strong> I choose tone and explain why. Na only you fit approve WhatsApp.</p>
      </section>
      <section className="weekly-summary" aria-labelledby="weekly-summary-title">
        <div><p className="weekly-summary__eyebrow">YOUR WEEK IN A VOICE NOTE</p><h2 id="weekly-summary-title">The money wey move</h2><p>{peopleOwing} people owe {formatNaira(totalOwed)} now.{weeklyPaidCount === null ? " Tap listen to hear what came in this week." : ` ${weeklyPaidCount} payment${weeklyPaidCount === 1 ? "" : "s"} came in this week, worth ${formatNaira(weeklyPaidAmount ?? 0)}.`}</p></div>
        <div className="weekly-summary__actions">
          <button className="paper-button" type="button" onClick={() => void playWeeklySummary()} disabled={speaking}><Icon name="play" />{speaking ? "I dey read am…" : "Listen to summary"}</button>
          <SummaryVoiceNote key={`${snapshot.shop.id}:${summaryText}:${snapshot.shop.language}`} text={summaryText} language={snapshot.shop.language} />
        </div>
      </section>
      <div className="agent-runbar">
        <p><strong>{drafts.length} reminders ready</strong><span>{skipped.length} people skipped · Nothing sends by itself.</span></p>
        <button className="agent-run-button" type="button" onClick={() => void run()} disabled={running}>
          <span className="agent-run-button__icon"><Icon name="sparkles" width={23} height={23} /></span>
          <span><strong>{running ? "Checking who is due…" : "Check who needs a reminder"}</strong><small>Review each message before opening WhatsApp</small></span>
          <Icon name="chevron-right" width={22} height={22} />
        </button>
      </div>
      {error ? <div className="inline-error" role="alert">{error}</div> : null}

      <section className="agent-list" aria-live="polite">
        {drafts.length ? drafts.map((run, index) => {
          const ledger = ledgers.find((item) => item.customer.id === run.customerId);
          if (!ledger) return null;
          return (
            <article className="agent-draft" key={run.id}>
              <div className="agent-draft__number">{String(index + 1).padStart(2, "0")}</div>
              <div className="agent-draft__top"><div><h2>{ledger.customer.displayName}</h2><p>{formatNaira(ledger.balanceKobo)} · {ledger.daysOverdue} days late</p></div><span>{run.tone} tone</span></div>
              <blockquote>{run.reason}</blockquote>
              <div className="agent-draft__actions">
                <button className="ink-button" type="button" onClick={() => setSelected(ledger)}>Review reminder <Icon name="chevron-right" /></button>
                {mode === "demo" ? <button className="text-button" type="button" onClick={() => dismissAgentRun(run.id)}>Skip today</button> : null}
              </div>
            </article>
          );
        }) : (
          <div className="agent-empty"><Icon name="check" width={40} height={40} /><h2>No reminder dey wait.</h2><p>Run the agent again after payment or when due date pass. If person remind recently, I go skip am.</p><Link href="/book">Check who owe me</Link></div>
        )}
      </section>

      {skipped.length ? <details className="agent-skipped"><summary>Why I skip {skipped.length} customer{skipped.length === 1 ? "" : "s"} <Icon name="chevron-right" /></summary>{skipped.map((run) => { const customer = snapshot.customers.find((item) => item.id === run.customerId); return <div key={run.id}><strong>{customer?.displayName ?? "Customer"}</strong><p>{run.reason}</p></div>; })}</details> : null}

      <footer className="agent-safety"><Icon name="check" /><p><strong>No ghost sending.</strong> Every message stays as draft until you tap “Open WhatsApp”. The agent no dey write free-text insults and e no dey score anybody.</p></footer>
      {selected ? <ReminderSheet ledger={selected} open onClose={() => setSelected(null)} /> : null}
    </div>
  );
}
