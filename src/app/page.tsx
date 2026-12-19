"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { PaymentStamp, playPaymentThud } from "@/components/payment-stamp";
import { useLedger } from "@/components/ledger-provider";
import styles from "./landing.module.css";

const examples = [
  { label: "Say it", heading: "Speak to your book", detail: "“Iya Bisi collect two Indomie and Peak milk, ₦1,800. She go pay Friday.”" },
  { label: "Check it", heading: "Review the entry", detail: "Iya Bisi · Indomie and Peak milk · ₦1,800. Check the details before saving." },
  { label: "Remind", heading: "Prepare a kind reminder", detail: "“Hello Iya Bisi, a gentle reminder about the ₦1,800 in your shop book.”" },
  { label: "E don pay", heading: "Stamp it paid", detail: "Iya Bisi paid in full. Her page closes and her receipt shows ₦0 remaining." },
];

export default function LandingPage() {
  const router = useRouter();
  const { enterDemo, leaveDemo } = useLedger();
  const [example, setExample] = useState(0);
  function tryDemo() {
    enterDemo();
    router.push("/book");
  }

  return (
    <main id="main-content" className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="Gbese Book home">
          <span className={styles.mark} aria-hidden="true">
            <svg viewBox="0 0 36 36"><path d="M9 5h20v26H9z" fill="#fffdf5" stroke="currentColor" strokeWidth="2"/><path d="M14 6v24M17 13h9M17 18h9M17 23h7" fill="none" stroke="#1f3a93" strokeWidth="1.8"/><path d="M6 8h3m-3 6h3m-3 6h3m-3 6h3" stroke="#d9473b" strokeWidth="2"/></svg>
          </span>
          <strong>Gbese Book</strong>
        </Link>
        <nav aria-label="Main navigation" className={styles.nav}>
          <a href="#how-it-works" className={styles.howLink}>How it works</a>
          <Link href="/unlock" onClick={leaveDemo} className={styles.signIn}>Sign in</Link>
        </nav>
      </header>

      <section className={styles.hero} aria-labelledby="landing-title">
        <div className={styles.intro}>
          <h1 id="landing-title">Talk am.<br />Know who<br />owe you.</h1>
          <p className={styles.description}>A shop credit book you can speak to. Record what people collect, check their balances and prepare polite reminders.</p>
          <div className={styles.actions}>
            <Link href="/open" onClick={leaveDemo} className={styles.primary}>Open your book <Icon name="chevron-right" width={20} height={20} /></Link>
            <button type="button" className={styles.secondary} onClick={tryDemo}>Try Mama Tolu&apos;s demo book</button>
          </div>
          <p className={styles.note}>No sign-up for the demo. It uses made-up shop records and moves no money.</p>
        </div>

        <div className={styles.preview}>
          <div className={styles.paper}>
            <div className={styles.paperHeader}><span>Mama Tolu&apos;s book</span><span>Sample page</span></div>
            <div className={styles.previewBody} aria-live="polite" aria-atomic="true">
              <span className={styles.previewIcon} aria-hidden="true">
                <Icon name={example === 0 ? "mic" : example === 1 ? "book" : example === 2 ? "send" : "check"} width={28} height={28} />
              </span>
              <h2>{examples[example].heading}</h2>
              <p>{examples[example].detail}</p>
            </div>
            <div className={`${styles.entryLine} ${example === 3 ? styles.entryPaid : ""}`}><span>Iya Bisi</span><strong>{example === 3 ? "₦0" : "₦1,800"}</strong></div>
            {example === 3 ? <div className={styles.stampSpot}><PaymentStamp key="landing-stamp" full label="₦1,800" /></div> : null}
          </div>
          <div className={styles.steps} aria-label="Explore the sample page">
            {examples.map((item, index) => (
              <button key={item.label} type="button" aria-pressed={example === index} onClick={() => { setExample(index); if (index === 3) playPaymentThud(); }}>{item.label}</button>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className={styles.how} aria-labelledby="how-title">
        <h2 id="how-title">From spoken entry to clear balance</h2>
        <ol>
          <li><span>01</span><div><strong>Say or scan</strong><p>Talk through an entry or take a photo of an old page.</p></div></li>
          <li><span>02</span><div><strong>Check the details</strong><p>Review the name, items and amount before saving.</p></div></li>
          <li><span>03</span><div><strong>Follow up kindly</strong><p>See who owes you and prepare a WhatsApp reminder.</p></div></li>
        </ol>
      </section>
      <footer className={styles.footer}><span>Pidgin, Yorùbá, Hausa, Igbo and English</span><span>Gbese Book by Team Win</span></footer>
    </main>
  );
}
