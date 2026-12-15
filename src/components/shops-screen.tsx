"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { useLedger } from "@/components/ledger-provider";
import { formatNaira, getCustomerBalance } from "@/lib/domain";
import type { Language, Shop } from "@/lib/types";

const LANGUAGE_LABEL: Record<Language, string> = {
  pcm: "Pidgin",
  yo: "Yorùbá",
  ha: "Hausa",
  ig: "Igbo",
  en: "English",
};

export function ShopsScreen() {
  const { snapshot, switchShop, createShop, mode, showToast } = useLedger();
  const router = useRouter();
  const [shopName, setShopName] = useState("");
  const [language, setLanguage] = useState<Language>("pcm");
  const [saving, setSaving] = useState(false);

  const rows = useMemo(
    () =>
      snapshot.shops.map((shop) => {
        const customers = snapshot.customers.filter((customer) => customer.shopId === shop.id);
        const entries = snapshot.entries.filter((entry) => entry.shopId === shop.id);
        const payments = snapshot.payments.filter((payment) => payment.shopId === shop.id);
        const owedKobo = customers.reduce(
          (sum, customer) => sum + getCustomerBalance(customer.id, entries, payments),
          0,
        );
        return { shop, customerCount: customers.length, owedKobo };
      }),
    [snapshot],
  );

  function choose(shop: Shop) {
    if (shop.id !== snapshot.shop.id) {
      switchShop(shop.id);
      if (mode === "demo") showToast(`You don open ${shop.shopName} book.`, "info");
    }
    router.push("/book");
  }

  async function addShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await createShop(shopName, language);
      showToast(`${shopName.trim()} book don open.`);
      setShopName("");
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : "Could not add that shop.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="shops-page">
      <header className="agent-heading">
        <div>
          <p>{mode === "demo" ? "Demo books" : "Your shops"}</p>
          <h1>Which book<br />we open today?</h1>
        </div>
        <span className="agent-heading__sun" aria-hidden="true">☀</span>
      </header>
      <section className="agent-method">
        <Icon name="book" />
        <p>One phone, many kiosks. <strong>Every shop get im own customers, entries and reminders.</strong> Tap one book make you switch — nothing go mix.</p>
      </section>

      <ul className="shops-list">
        {rows.map(({ shop, customerCount, owedKobo }) => {
          const active = shop.id === snapshot.shop.id;
          return (
            <li key={shop.id}>
              <button
                type="button"
                className={active ? "shop-row is-active" : "shop-row"}
                onClick={() => choose(shop)}
                aria-pressed={active}
              >
                <span className="shop-row__number" aria-hidden="true">{active ? "✓" : ""}</span>
                <span className="shop-row__body">
                  <strong>{shop.shopName}</strong>
                  <small>{shop.ownerName} · {LANGUAGE_LABEL[shop.language]}</small>
                  <small>
                    {customerCount} customer{customerCount === 1 ? "" : "s"} ·{" "}
                    {owedKobo > 0 ? `${formatNaira(owedKobo)} dey wait` : "nothing dey wait"}
                  </small>
                </span>
                <Icon name="chevron-right" />
              </button>
            </li>
          );
        })}
      </ul>

      <form className="add-shop-form" onSubmit={(event) => void addShop(event)}>
        <h2>Add another shop book</h2>
        <label className="field"><span>Shop name</span><input value={shopName} onChange={(event) => setShopName(event.target.value)} placeholder="Aunty Bisi provisions" maxLength={120} required /></label>
        <label className="field"><span>Book language</span><select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>{(Object.entries(LANGUAGE_LABEL) as [Language, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <button className="ink-button" type="submit" disabled={saving}>{saving ? "Adding book…" : "Add shop book"}<Icon name="chevron-right" /></button>
        <small>Every book keeps its own customers, entries and reminders.</small>
      </form>

      <Link className="association-link" href="/book/association"><span><strong>Run a market group</strong><small>See totals from other shop owners with an invite code.</small></span><Icon name="chevron-right" /></Link>

      <footer className="agent-safety">
        <Icon name="check" />
        <p><strong>Each book stays separate.</strong> Add another shop here, or open a market group to share only shop totals with other owners.</p>
      </footer>
    </div>
  );
}
