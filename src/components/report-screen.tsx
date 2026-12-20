"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { shopStatement, statementText } from "@/lib/credit";
import { formatNaira } from "@/lib/domain";

const pct = (share: number) => `${Math.round(share * 100)}%`;
const niceDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function ReportScreen() {
  const { snapshot, mode, showToast } = useLedger();
  const statement = useMemo(() => shopStatement(snapshot), [snapshot]);
  const text = useMemo(() => statementText(statement, snapshot.shop.shopName), [statement, snapshot.shop.shopName]);
  const top = Math.max(1, ...statement.months.flatMap((month) => [month.givenKobo, month.collectedKobo]));
  const customersRated = statement.reliability.good + statement.reliability.mixed + statement.reliability.risk + statement.reliability.new;

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${snapshot.shop.shopName} credit record`, text });
        return;
      } catch {
        // The owner closed the share sheet; fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("Record don copy. Paste am for WhatsApp or email.");
    } catch {
      showToast("This phone no gree copy. Use Save as PDF instead.", "error");
    }
  }

  return (
    <div className="report-page">
      <Link href="/book" className="back-link report-hide-print"><Icon name="arrow-left" /> Who owe me</Link>
      <header className="report-heading">
        <p>Your book, your record</p>
        <h1>Credit record</h1>
        <span>{snapshot.shop.shopName} · last {statement.days} days · {niceDate(statement.from)} to {niceDate(statement.to)}</span>
      </header>

      <p className="report-why">
        Banks and cooperatives ask small shops for records before they lend. Every debt and payment you put in this book becomes that record. Nobody gets it unless you share it.
      </p>

      <section className="report-figures" aria-label="Main figures">
        <div className="report-figure report-figure--big"><span>Already repaid</span><strong>{pct(statement.repaidShare)}</strong><small>of {formatNaira(statement.givenKobo)} credit given</small></div>
        <div className="report-figure"><span>Collected</span><strong>{formatNaira(statement.collectedKobo)}</strong><small>{statement.payments} payments</small></div>
        <div className="report-figure"><span>Paid by due day</span><strong>{statement.repaidShare ? pct(statement.onTimeShare) : "No data"}</strong><small>of cleared pages</small></div>
        <div className="report-figure"><span>Days to repay</span><strong>{statement.averageDaysToRepay ?? "No data"}</strong><small>on average</small></div>
        <div className="report-figure"><span>Still outside</span><strong>{formatNaira(statement.outstandingKobo)}</strong><small>{formatNaira(statement.atRiskKobo)} over 2 weeks late</small></div>
      </section>

      <section className="report-months" aria-labelledby="months-title">
        <h2 id="months-title">Month by month</h2>
        <div className="report-legend"><span className="is-given">Credit given</span><span className="is-collected">Collected</span></div>
        {statement.months.map((month) => (
          <div className="report-month" key={month.key}>
            <b>{month.label}</b>
            <div className="report-bars">
              <div className="report-bar is-given" style={{ width: `${(month.givenKobo / top) * 100}%` }}><span>{formatNaira(month.givenKobo)}</span></div>
              <div className="report-bar is-collected" style={{ width: `${(month.collectedKobo / top) * 100}%` }}><span>{formatNaira(month.collectedKobo)}</span></div>
            </div>
          </div>
        ))}
      </section>

      <section className="report-habits" aria-labelledby="habits-title">
        <h2 id="habits-title">How your customers pay</h2>
        <ul>
          <li className="reliability--good"><span className="reliability__dot" aria-hidden="true" /><b>{statement.reliability.good}</b> pay on time</li>
          <li className="reliability--mixed"><span className="reliability__dot" aria-hidden="true" /><b>{statement.reliability.mixed}</b> sometimes late</li>
          <li className="reliability--risk"><span className="reliability__dot" aria-hidden="true" /><b>{statement.reliability.risk}</b> often late</li>
          <li className="reliability--new"><span className="reliability__dot" aria-hidden="true" /><b>{statement.reliability.new}</b> new in the book</li>
        </ul>
        <p>{customersRated} customers · {statement.returningCustomers} came back for credit more than once · book kept on {statement.activeDays} different days</p>
      </section>

      <div className="report-actions report-hide-print">
        <button className="ink-button" type="button" onClick={() => void share()}><Icon name="send" /> Share record</button>
        <button className="paper-button" type="button" onClick={() => window.print()}>Save as PDF</button>
      </div>

      <p className="report-note">
        This summary is worked out from the shop&apos;s own entries in Gbese Book. It is not a credit score, and a lender may still ask for more.
        {mode === "demo" ? " This demo book uses made-up shop records." : ""}
      </p>
    </div>
  );
}
