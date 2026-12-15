"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLedger } from "@/components/ledger-provider";

export default function LandingPage() {
  const router = useRouter();
  const { enterDemo, leaveDemo } = useLedger();
  function tryDemo() {
    enterDemo();
    router.push("/book");
  }

  return <main id="main-content" className="landing-page">
    <header className="landing-header">
      <Link href="/" className="landing-brand" aria-label="Gbese Book home"><span>GB</span><strong>Gbese Book</strong></Link>
      <nav aria-label="Main navigation"><Link href="/unlock" onClick={leaveDemo}>Sign in</Link><Link className="landing-header__open" href="/open" onClick={leaveDemo}>Open your book</Link></nav>
    </header>

    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-copy">
        <p className="landing-kicker"><span /> MADE FOR THE SHOP BOOK</p>
        <h1 id="landing-title">The book wey<br /> <em>remembers.</em></h1>
        <p className="landing-deck">Say who collect what. Gbese Book writes it down, keeps every balance clear, and helps you remind them with respect.</p>
        <div className="landing-actions">
          <Link className="ink-button" href="/open" onClick={leaveDemo}>Open your book <span aria-hidden="true">↗</span></Link>
          <button className="landing-demo" type="button" onClick={tryDemo}><span aria-hidden="true">▷</span> Try Mama Tolu&apos;s demo book</button>
        </div>
        <p className="landing-safety">A sample book opens with made-up customer details. No real messages are sent.</p>
      </div>
      <div className="landing-art" aria-label="An exercise book page showing a sample shop debt">
        <div className="landing-pencil" aria-hidden="true">one book · every balance</div>
        <article className="landing-notebook">
          <div className="landing-notebook__head"><span>Mama Tolu&apos;s book</span><span>THIS WEEK</span></div>
          <div className="landing-notebook__total"><small>Still dey wait</small><strong>₦14,300</strong><span>3 people owe</span></div>
          <div className="landing-notebook__entry"><span>Iya Bisi</span><strong>₦1,800</strong><small>Indomie + Peak milk</small></div>
          <div className="landing-notebook__entry"><span>Mama Nkechi</span><strong>₦3,200</strong><small>Soap and provisions</small></div>
          <div className="landing-notebook__entry"><span>Kunle</span><strong>₦1,800</strong><small>Bread and eggs</small></div>
          <div className="landing-notebook__stamp">DON PAY</div>
        </article>
        <div className="landing-speech" aria-hidden="true"><span>“Iya Bisi collect two Indomie…”</span><i>•••</i></div>
      </div>
    </section>

    <section className="landing-how" aria-labelledby="how-title">
      <div className="landing-how__heading"><p>From notebook to clear record</p><h2 id="how-title">One thumb. Three small steps.</h2></div>
      <ol>
        <li><b>01</b><div><strong>Talk it in</strong><p>Say the name, the goods, the amount and when they’ll pay.</p></div></li>
        <li><b>02</b><div><strong>Check the page</strong><p>Review every detail before it enters your book.</p></div></li>
        <li><b>03</b><div><strong>Keep it kind</strong><p>See who is late and prepare a polite WhatsApp reminder.</p></div></li>
      </ol>
    </section>
    <footer className="landing-footer"><span>Pidgin · Yorùbá · Hausa · Igbo · English</span><span>Built for the people who keep the market moving.</span><Link href="/open">Start a shop book</Link></footer>
  </main>;
}
