"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { PaymentSheet } from "@/components/payment-sheet";
import { ReminderSheet } from "@/components/reminder-sheet";
import { allocatePayments, buildCustomerLedgers, formatNaira, friendlyDay, itemsLabel, normaliseNigerianPhone } from "@/lib/domain";
import { customerReliability } from "@/lib/credit";
import { speakText } from "@/lib/speech";

export function CustomerScreen({ customerId }: { customerId: string }) {
  const { snapshot, resolveDispute, updateCustomer, showToast } = useLedger();
  const ledgers = useMemo(() => buildCustomerLedgers(snapshot), [snapshot]);
  const ledger = ledgers.find((item) => item.customer.id === customerId);
  const [reminding, setReminding] = useState(false);
  const [paying, setPaying] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phone, setPhone] = useState(ledger?.customer.phone ?? "");

  if (!ledger) {
    return <div className="not-found-page"><h1>This page no dey the book.</h1><Link href="/book">Go back home</Link></div>;
  }

  const { customer } = ledger;
  const allocated = allocatePayments(ledger.entries, ledger.payments).entries;
  const timeline = [
    ...allocated.map((entry) => ({ type: "entry" as const, date: entry.createdAt, entry })),
    ...ledger.payments.map((payment) => ({ type: "payment" as const, date: payment.createdAt, payment })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const disputes = snapshot.disputes.filter((dispute) => dispute.customerId === customerId && dispute.status === "open");

  async function savePhone() {
    if (!normaliseNigerianPhone(phone)) {
      showToast("Use a Nigerian number like 0803 123 4567.", "error");
      return;
    }
    await updateCustomer(customer.id, { phone });
    setEditingPhone(false);
    showToast("WhatsApp number don update.");
  }

  return (
    <div className="customer-page">
      <Link href="/book" className="back-link"><Icon name="arrow-left" /> Who owe me</Link>
      <header className="customer-heading">
        <div><p>Customer page</p><h1>{customer.displayName}</h1><span>In the book since {friendlyDay(customer.createdAt.slice(0, 10)).replace(/^on /, "")}</span></div>
        <span className={`customer-balance-dot ${ledger.balanceKobo ? "is-open" : "is-paid"}`} aria-label={ledger.balanceKobo ? "Open balance" : "Paid"} />
      </header>

      {(() => {
        const reliability = customerReliability(ledger.entries, ledger.payments);
        return (
          <section className={`reliability reliability--${reliability.level}`} aria-label="Payment habit">
            <span className="reliability__dot" aria-hidden="true" />
            <div><strong>{reliability.label}</strong><span>{reliability.detail}</span></div>
          </section>
        );
      })()}

      {disputes.map((dispute) => {
        const proof = ledger.entries.find((entry) => entry.id === dispute.entryId) ?? ledger.entries[0];
        return (
          <section className="proof-dispute" key={dispute.id}>
            <p className="proof-dispute__label">CUSTOMER TALK SAY “THIS NO CORRECT”</p>
            <blockquote>{dispute.reason}</blockquote>
            {proof ? <div className="proof-dispute__evidence"><span>What the shop wrote down</span><p>“{proof.transcript}”</p><div>{proof.voiceUrl ? <audio controls preload="none" src={proof.voiceUrl}>Your browser no fit play this voice note.</audio> : <button className="text-button" type="button" onClick={() => void speakText(proof.transcript, customer.language)}><Icon name="play" /> Listen</button>}<small>{new Date(proof.createdAt).toLocaleString("en-NG")}</small></div></div> : null}
            <button className="text-button" type="button" onClick={() => resolveDispute(dispute.id)}><Icon name="check" /> Mark say we don sort am</button>
          </section>
        );
      })}

      <section className="customer-contact">
        <div><span>WhatsApp</span><strong>{customer.phone || "No number yet"}</strong></div>
        <div className="customer-contact__actions">
          {customer.phone && !editingPhone ? <a className="call-link" href={`tel:${customer.phone.replace(/\s/g, "")}`} aria-label={`Call ${customer.displayName}`}><Icon name="phone" width={18} height={18} /> Call</a> : null}
          <button className="text-button" type="button" onClick={() => setEditingPhone((current) => !current)}>{editingPhone ? "Cancel" : "Change"}</button>
        </div>
        {editingPhone ? <form onSubmit={(event) => { event.preventDefault(); void savePhone(); }}><label htmlFor="customer-phone">Nigerian WhatsApp number</label><div><input id="customer-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0803 123 4567" /><button type="submit" aria-label="Save phone number"><Icon name="check" /></button></div></form> : null}
      </section>

      <section className="customer-ledger" aria-label={`${customer.displayName} ledger history`}>
        {timeline.length ? timeline.map((item) => item.type === "entry" ? (
          <article className={`customer-entry is-${item.entry.status}`} key={item.entry.id}>
            <div className="customer-entry__date"><span>{new Date(item.entry.createdAt).toLocaleDateString("en-NG", { day: "2-digit", month: "short" })}</span><small>Due {friendlyDay(item.entry.dueDate)}</small></div>
            <div className="customer-entry__body"><h2>{itemsLabel(item.entry)}</h2><p>{item.entry.transcript}</p>{item.entry.status === "part" ? <span>Part pay: {formatNaira(item.entry.paidKobo)} don enter</span> : null}</div>
            <strong>{item.entry.status === "paid" ? <span className="mini-stamp">DON PAY</span> : formatNaira(item.entry.balanceKobo)}</strong>
          </article>
        ) : (
          <article className="customer-payment" key={item.payment.id}><span>{new Date(item.payment.createdAt).toLocaleDateString("en-NG", { day: "2-digit", month: "short" })}</span><p><strong>{item.payment.method === "cash" ? "Cash" : item.payment.method === "transfer" ? "Transfer" : "Paystack"} payment</strong> enter book</p><b>−{formatNaira(item.payment.amountKobo)}</b></article>
        )) : <div className="empty-ledger"><p>Nothing dey this page yet.</p></div>}
      </section>

      <section className={`double-balance ${ledger.balanceKobo ? "" : "is-clear"}`}><span>{ledger.balanceKobo ? "Balance wey remain" : "Page clear"}</span><strong>{ledger.balanceKobo ? formatNaira(ledger.balanceKobo) : <span className="mini-stamp">DON PAY</span>}</strong></section>
      <div className="customer-actions">
        <button className="paper-button" data-guide="remind" type="button" onClick={() => setReminding(true)} disabled={!ledger.balanceKobo}><Icon name="send" /> Remind am</button>
        <button className="ink-button" type="button" onClick={() => setPaying(true)} disabled={!ledger.balanceKobo}><Icon name="money" /> E don pay</button>
      </div>

      {ledger.reminders.length ? <section className="reminder-history"><h2>Reminder history</h2>{ledger.reminders.map((reminder) => <div key={reminder.id}><span>{new Date(reminder.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}</span><p>{reminder.tone} tone · {reminder.language.toUpperCase()} · WhatsApp draft opened</p></div>)}</section> : null}

      {reminding ? <ReminderSheet ledger={ledger} open onClose={() => setReminding(false)} /> : null}
      {paying ? <PaymentSheet ledger={ledger} open onClose={() => setPaying(false)} /> : null}
    </div>
  );
}
