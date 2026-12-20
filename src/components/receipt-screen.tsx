"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { PaymentStamp, playPaymentThud } from "@/components/payment-stamp";
import { Sheet } from "@/components/sheet";
import { allocatePayments, formatNaira, itemsLabel } from "@/lib/domain";
import { speakText } from "@/lib/speech";
import type { ReceiptPayload } from "@/lib/types";

export function ReceiptScreen({ token }: { token: string }) {
  const { mode, hydrated, getReceipt, recordPayment, addDispute, showToast, snapshot } = useLedger();
  const demoReceipt = getReceipt(token);
  const [remoteReceipt, setRemoteReceipt] = useState<ReceiptPayload | null>(null);
  const [remoteError, setRemoteError] = useState("");
  const [loadingRemote, setLoadingRemote] = useState(mode === "remote");
  const [paying, setPaying] = useState(false);
  const [justPaid, setJustPaid] = useState(false);
  const [disputing, setDisputing] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeEntry, setDisputeEntry] = useState("");
  const [disputeSent, setDisputeSent] = useState(false);
  const [error, setError] = useState("");
  const [payerEmail, setPayerEmail] = useState("");
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [paymentStillPending, setPaymentStillPending] = useState(false);
  const [renderedAt] = useState(() => Date.now());
  const receipt = mode === "demo" ? demoReceipt : remoteReceipt;
  const liveCheckout = process.env.NEXT_PUBLIC_PAYSTACK_MODE === "live";

  const loadRemote = useCallback(async (quiet = false): Promise<ReceiptPayload | null> => {
    if (!quiet) setLoadingRemote(true);
    try {
      const response = await fetch(`/api/receipts/${token}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "This receipt no dey available.");
      setRemoteReceipt(data as ReceiptPayload);
      setRemoteError("");
      return data as ReceiptPayload;
    } catch (reason) {
      if (!quiet) setRemoteError(reason instanceof Error ? reason.message : "Receipt never load.");
      return null;
    } finally {
      if (!quiet) setLoadingRemote(false);
    }
  }, [token]);

  useEffect(() => {
    // Fetching a public receipt synchronizes this view with the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (mode === "remote") void loadRemote();
  }, [loadRemote, mode]);

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (mode !== "remote" || !reference) return;
    let attempts = 0;
    let active = true;
    let inFlight = false;
    const timer = window.setInterval(() => {
      if (inFlight) return;
      inFlight = true;
      attempts += 1;
      setCheckingPayment(true);
      // Ask Paystack directly on the first try and every few tries after, so the
      // receipt clears even when the webhook is slow or missing.
      const verify = attempts === 1 || attempts % 4 === 0
        ? fetch(`/api/pay/${token}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }) }).catch(() => null)
        : Promise.resolve(null);
      void verify.then(() => loadRemote(true)).then((updated) => {
        if (!active) return;
        if (updated?.payments.some((payment) => payment.paystackRef === reference)) {
          window.clearInterval(timer);
          setCheckingPayment(false);
          setPaymentStillPending(false);
          setPaymentConfirmed(true);
        } else if (attempts >= 15) {
          window.clearInterval(timer);
          setCheckingPayment(false);
          setPaymentStillPending(true);
        }
      }).finally(() => { inFlight = false; });
    }, 2_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [loadRemote, mode, token]);

  const allocation = useMemo(() => receipt ? allocatePayments(receipt.entries, receipt.payments).entries : [], [receipt]);

  async function pay() {
    if (!receipt) return;
    setPaying(true);
    setError("");
    try {
      if (mode === "demo") {
        await recordPayment(receipt.customer.id, receipt.balanceKobo, "paystack");
        setJustPaid(true);
        playPaymentThud();
        showToast("Demo payment enter—no real money move.", "info");
      } else {
        const response = await fetch(`/api/pay/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: payerEmail }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Paystack test checkout no fit open.");
        window.location.assign(data.authorizationUrl);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Payment no work. Try transfer instead.");
    } finally {
      setPaying(false);
    }
  }

  async function copyAccount() {
    if (!receipt?.shop.accountNumber) return;
    try {
      await navigator.clipboard.writeText(receipt.shop.accountNumber);
      showToast("Account number don copy.");
    } catch {
      showToast(`Account number: ${receipt.shop.accountNumber}`, "info");
    }
  }

  async function submitDispute() {
    if (!disputeReason.trim()) return;
    try {
      await addDispute(token, disputeReason.trim(), disputeEntry || undefined);
      setDisputeSent(true);
      setDisputing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Dispute never save. Try again.");
    }
  }

  if (!hydrated || loadingRemote) return <main className="receipt-page"><div className="page-loading"><span /> Opening receipt…</div></main>;

  if (!receipt) {
    return <main className="receipt-page"><section className="receipt-missing"><Icon name="receipt" width={46} height={46} /><h1>This receipt no open.</h1><p>{remoteError || (mode === "demo" ? "Demo receipts stay on the device where the reminder was created. Connect Postgres to open them on another phone." : "Check the link or ask the shop to send am again.")}</p><Link href="/">Open Gbese Book</Link></section></main>;
  }

  const expired = new Date(receipt.expiresAt).getTime() < renderedAt;
  const latestReminder = snapshot.reminders.find((reminder) => reminder.receiptToken === token);
  const listenText = latestReminder?.message ?? `${receipt.customer.displayName}, your balance for ${receipt.shop.shopName} na ${formatNaira(receipt.balanceKobo)}. Check the items for this receipt.`;

  return (
    <main className="receipt-page">
      <div className="receipt-trust"><Icon name="receipt" width={16} height={16} /><span>Private receipt link · no login</span><span>{mode === "demo" ? "DEMO ONLY" : liveCheckout ? "LIVE PAYMENTS" : "TEST PAYMENTS"}</span></div>
      {checkingPayment ? <p className="payment-confirmation" role="status">We’re checking with the shop. This receipt will update after the payment is confirmed.</p> : null}
      {paymentConfirmed ? <p className="payment-confirmation" role="status">Payment confirmed. Thank you.</p> : null}
      {paymentStillPending ? <p className="payment-confirmation" role="status">The shop has not confirmed this payment yet. Wait a moment before trying again. <button className="text-button" type="button" onClick={() => window.location.reload()}>Check again</button></p> : null}
      <article className="thermal-receipt">
        <header className="receipt-header"><span>GBESE BOOK / CUSTOMER RECEIPT</span><h1>{receipt.shop.shopName}</h1><p>For {receipt.customer.displayName}</p><small>Valid until {new Date(receipt.expiresAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</small></header>
        <button className="listen-receipt" type="button" onClick={() => void speakText(listenText, receipt.customer.language)}><Icon name="headphones" /><span><strong>Listen to this receipt</strong><small>Spitch voice when connected · phone voice as backup</small></span><Icon name="play" /></button>
        <section className="receipt-lines">
          <div className="receipt-lines__head"><span>ITEM / DATE</span><span>AMOUNT</span></div>
          {allocation.map((entry) => <div className="receipt-line" key={entry.id}><div><strong>{itemsLabel(entry)}</strong><span>{new Date(entry.createdAt).toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" })} · due {new Date(`${entry.dueDate}T12:00:00Z`).toLocaleDateString("en-NG", { day: "2-digit", month: "short", timeZone: "UTC" })}</span>{entry.status === "part" ? <small>Paid {formatNaira(entry.paidKobo)} · remaining</small> : entry.status === "paid" ? <small>Fully paid</small> : null}</div><b>{formatNaira(entry.status === "paid" ? 0 : entry.balanceKobo)}</b></div>)}
        </section>
        {receipt.payments.length ? <section className="receipt-payments"><span>PAYMENTS ALREADY ENTER</span>{receipt.payments.map((payment) => <div key={payment.id}><span>{new Date(payment.createdAt).toLocaleDateString("en-NG", { day: "2-digit", month: "short" })} · {payment.method}</span><b>−{formatNaira(payment.amountKobo)}</b></div>)}</section> : null}
        <div className="tear-line"><span>✂</span></div>
        <section className="receipt-balance"><span>{receipt.balanceKobo ? "BALANCE REMAIN" : "BALANCE CLEAR"}</span><strong>{formatNaira(receipt.balanceKobo)}</strong>{receipt.balanceKobo === 0 ? <PaymentStamp full label="Thank you" /> : null}</section>
        {justPaid ? <p className="demo-payment-note">Demo payment recorded on this device. No real money move and Paystack never charge anybody.</p> : null}
        {expired ? <p className="inline-error">This receipt link don expire. Ask the shop for a new one.</p> : null}
        {receipt.balanceKobo > 0 && !expired ? <div className="receipt-pay-actions">{mode === "remote" ? <label className="field"><span>Email for payment receipt</span><input type="email" autoComplete="email" value={payerEmail} onChange={(event) => setPayerEmail(event.target.value)} placeholder="you@example.com" required /></label> : null}<button className="ink-button ink-button--full" type="button" onClick={() => void pay()} disabled={paying || (mode === "remote" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail))}>{paying ? "I dey open payment…" : mode === "demo" ? "Try demo payment" : "Pay with card or bank"}<Icon name="wallet" /></button><small>{mode === "demo" ? "Practice only—no real money moves." : liveCheckout ? "Real money moves only when the payer completes the live checkout." : "Test checkout only—no real money moves."}</small></div> : null}
        {receipt.shop.accountNumber ? <section className="transfer-details"><span>OR SEND NORMAL TRANSFER</span><div className="transfer-details__account"><strong>{receipt.shop.bankName}</strong><b>{receipt.shop.accountNumber}</b><small>{receipt.shop.accountName}</small></div><button className="paper-button" type="button" onClick={() => void copyAccount()}><Icon name="copy" /> Copy account number</button>{mode === "demo" ? <small>Demo bank details—no be real account.</small> : null}</section> : null}
        {error ? <div className="inline-error" role="alert">{error}</div> : null}
        {disputeSent ? <p className="dispute-sent" role="status"><Icon name="check" /> Your correction don reach the shop. Both of una go see the same original note.</p> : null}
        <button className="dispute-button" type="button" onClick={() => setDisputing(true)} disabled={disputeSent}>This no correct? <span>Tell the shop wetin wrong</span><Icon name="chevron-right" /></button>
        <footer className="receipt-footer"><span>Sent with <strong>Gbese Book.</strong></span><Link href="/">Your shop fit use am too.</Link><small>No credit score. No public debt list. Just this receipt.</small></footer>
      </article>
      <Sheet open={disputing} onClose={() => setDisputing(false)} title="Wetin no correct?" eyebrow="The shop go see your note and the original evidence">
        <div className="dispute-form"><label className="field"><span>Which line?</span><select value={disputeEntry} onChange={(event) => setDisputeEntry(event.target.value)}><option value="">The whole receipt</option>{receipt.entries.map((entry) => <option value={entry.id} key={entry.id}>{itemsLabel(entry)} — {formatNaira(entry.amountKobo)}</option>)}</select></label><label className="field"><span>Tell the shop</span><textarea value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)} rows={4} placeholder="Example: Na one Indomie I collect, no be two." required /></label><p>Your note no dey public. No insult, just explain wetin you remember.</p><button className="ink-button ink-button--full" type="button" onClick={() => void submitDispute()} disabled={!disputeReason.trim()}>Send correction to shop <Icon name="send" /></button></div>
      </Sheet>
    </main>
  );
}
