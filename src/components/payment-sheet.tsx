"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { PaymentStamp, playPaymentThud } from "@/components/payment-stamp";
import { Sheet } from "@/components/sheet";
import { formatNaira, parseNairaInput } from "@/lib/domain";
import type { CustomerLedger, PaymentMethod } from "@/lib/types";

export function PaymentSheet({ ledger, open, onClose }: { ledger: CustomerLedger; open: boolean; onClose: () => void }) {
  const { recordPayment } = useLedger();
  const [amount, setAmount] = useState(String(ledger.balanceKobo / 100));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ full: boolean; balanceKobo: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const amountKobo = parseNairaInput(amount) ?? 0;

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function save() {
    if (!amountKobo) {
      setError("Put the amount wey dem pay.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payment = await recordPayment(ledger.customer.id, amountKobo, method);
      setResult(payment);
      playPaymentThud();
      timer.current = setTimeout(onClose, 1700);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Payment never save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={result ? "Payment don enter" : `${ledger.customer.displayName} don pay`} eyebrow="Cash or transfer" preventClose={saving}>
      {result ? (
        <div className="payment-complete">
          <PaymentStamp full={result.full} label={formatNaira(amountKobo)} />
          <p>{result.full ? "The balance don clear. Oya, stamp am!" : `${formatNaira(result.balanceKobo)} still remain for the page.`}</p>
        </div>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <div className="payment-balance"><span>Balance before this payment</span><strong>{formatNaira(ledger.balanceKobo)}</strong></div>
          <label className="payment-amount">
            <span>Amount wey dem pay</span>
            <div><b>₦</b><input autoFocus value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" aria-describedby="payment-remaining" /></div>
          </label>
          <button className="text-button payment-all" type="button" onClick={() => setAmount(String(ledger.balanceKobo / 100))}>Use full balance</button>
          <p id="payment-remaining" className="payment-remaining">
            {amountKobo > ledger.balanceKobo ? `${formatNaira(amountKobo - ledger.balanceKobo)} go remain as customer credit` : `${formatNaira(Math.max(0, ledger.balanceKobo - amountKobo))} go remain`}
          </p>
          <fieldset className="method-switch">
            <legend>How dem pay?</legend>
            {(["cash", "transfer"] as PaymentMethod[]).map((item) => (
              <label key={item}><input type="radio" name="method" checked={method === item} onChange={() => setMethod(item)} /><span>{item === "cash" ? "Cash" : "Transfer"}</span></label>
            ))}
          </fieldset>
          {error ? <div className="inline-error" role="alert">{error}</div> : null}
          <button className="ink-button ink-button--full" type="submit" disabled={saving}>
            {saving ? "I dey save am…" : "Save payment"}<Icon name="check" />
          </button>
        </form>
      )}
    </Sheet>
  );
}
