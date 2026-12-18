"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { formatNaira, getCustomerBalance } from "@/lib/domain";

interface AssociationShop {
  id: string;
  shopName: string;
  ownerName: string;
  language: string;
  customerCount: number;
  owingKobo: number;
}

interface AssociationData {
  association: { id: string; name: string; inviteCode: string | null; role: "chair" | "member" } | null;
  shops: AssociationShop[];
}

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "This market group no open now. Try again.");
  return result;
}

export function AssociationScreen() {
  const { mode, snapshot, showToast } = useLedger();
  const [data, setData] = useState<AssociationData | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const demo = useMemo<AssociationData>(() => ({
    association: { id: "sample-market", name: "Yaba Market Circle", inviteCode: null, role: "chair" },
    shops: snapshot.shops.map((shop) => {
      const customers = snapshot.customers.filter((customer) => customer.shopId === shop.id);
      const entries = snapshot.entries.filter((entry) => entry.shopId === shop.id);
      const payments = snapshot.payments.filter((payment) => payment.shopId === shop.id);
      return {
        id: shop.id,
        shopName: shop.shopName,
        ownerName: shop.ownerName,
        language: shop.language,
        customerCount: customers.length,
        owingKobo: customers.reduce((total, customer) => total + getCustomerBalance(customer.id, entries, payments), 0),
      };
    }),
  }), [snapshot]);

  const load = useCallback(async () => {
    if (mode === "demo") { setData(demo); return; }
    try {
      setError("");
      setData(await request("/api/associations"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open the market group.");
    }
  }, [demo, mode]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>, action: "create" | "join") {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "demo") throw new Error("Open your own shop book to start a real market group.");
      await request("/api/associations", {
        method: action === "create" ? "POST" : "PUT",
        body: JSON.stringify(action === "create" ? { name } : { inviteCode: code }),
      });
      await load();
      showToast(action === "create" ? "Market group don open." : "You don join the market group.");
      setName("");
      setCode("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That market group no open.");
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite() {
    if (!data?.association?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(data.association.inviteCode);
      showToast("Invite code don copy.");
    } catch {
      showToast(`Invite code: ${data.association.inviteCode}`, "info");
    }
  }

  if (!data) return error ? <div className="association-page">
    <h1>Market group could not open</h1>
    <p className="inline-error" role="alert">{error}</p>
    <button className="ink-button" type="button" onClick={() => void load()}>Try again</button>
    <Link className="association-back" href="/book/shops">Back to my shop books</Link>
  </div> : <div className="page-loading"><span /> Opening market group…</div>;

  return <div className="association-page">
    <header className="agent-heading"><div><p>For market groups</p><h1>One circle.<br />Clear shop totals.</h1></div><span className="agent-heading__sun" aria-hidden="true">◎</span></header>
    <section className="agent-method"><Icon name="book" /><p>Shop owners join with an invite code. <strong>Members see each kiosk&apos;s total only.</strong> Customer names, entries and phone numbers stay inside each shop book.</p></section>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {data.association ? <>
      <section className="association-overview" aria-labelledby="association-name">
        <div className="association-overview__top"><div><small>{mode === "demo" ? "SAMPLE GROUP" : data.association.role === "chair" ? "GROUP CHAIRPERSON" : "GROUP MEMBER"}</small><h2 id="association-name">{data.association.name}</h2></div><span>{data.shops.length} shop books</span></div>
        <ul className="association-list">{data.shops.map((shop) => <li key={shop.id}><div><strong>{shop.shopName}</strong><small>{shop.ownerName} · {shop.customerCount} customer pages</small></div><b>{formatNaira(shop.owingKobo)}</b></li>)}</ul>
        <div className="association-overview__total"><span>Group total still owed</span><strong>{formatNaira(data.shops.reduce((total, shop) => total + shop.owingKobo, 0))}</strong></div>
      </section>
      {data.association.role === "chair" && data.association.inviteCode ? <section className="association-invite"><div><small>INVITE ANOTHER SHOP OWNER</small><strong>{data.association.inviteCode}</strong></div><button className="paper-button" type="button" onClick={() => void copyInvite()}>Copy invite code</button></section> : null}
      {mode === "demo" ? <p className="microcopy">These kiosks and balances are made-up sample data.</p> : null}
    </> : <section className="association-join">
      <form onSubmit={(event) => void submit(event, "create")}>
        <h2>Start a market group</h2>
        <label className="field"><span>Group name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Yaba Market Circle" minLength={2} required /></label>
        <button className="ink-button" type="submit" disabled={busy}>{busy ? "Opening group…" : "Create group"}</button>
      </form>
      <form onSubmit={(event) => void submit(event, "join")}>
        <h2>Join a market group</h2>
        <label className="field"><span>Invite code from your chairperson</span><input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} minLength={8} maxLength={16} autoCapitalize="characters" required /></label>
        <button className="paper-button" type="submit" disabled={busy}>{busy ? "Joining…" : "Join group"}</button>
      </form>
    </section>}
    <footer className="agent-safety"><Icon name="check" /><p><strong>Private by design.</strong> Group members see kiosk name, owner name and the total owed. They cannot open another shop&apos;s customer pages.</p></footer>
    <Link className="association-back" href="/book/shops">Back to my shop books</Link>
  </div>;
}
