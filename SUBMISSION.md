# Gbese Book: Zura Hack submission pack

Team Win · Fintech and payments track · Hard deadline Sunday 20 December 2026, 11:59 pm WAT.

Fill in the link marked `[X POST URL]` before you paste anything. The live site is on Render free tier, so open it about a minute before you demo or submit so it is awake (first load after idle takes about 50 seconds).

- Repo: https://github.com/Michvista/GbeseBook
- Live demo: https://gbese-book.onrender.com
- Raw screen recording for the video: `submission/gbese-book-screen-recording.mp4` (about 69 seconds, 1080x1920, no audio, not committed)

---

## 1. Short description (for the workspace field)

Gbese Book turns the "who owe me" notebook every Nigerian kiosk keeps into a ledger you talk to. Say "Iya Bisi collect two Indomie and Peak milk, ₦1,800, she go pay Friday" in Pidgin, Yorùbá, Hausa, Igbo or English, check the draft, and it is in the book. It shows who is late, drafts a polite WhatsApp reminder from the owner's own number, sends a private receipt link so nobody argues about the amount, and stamps DON PAY when the money comes in.

---

## 2. Write-up (about 500 words, in judging order)

### Gbese Book
Your shop's debt notebook, but it listens, remembers and reminds.

### The problem (Impact)
Every provision store, mama-put and POS stand gives credit. "Abeg, I go pay you Friday." It goes into a school exercise book in a hurry. Then the page tears, the customer says "na ₦1,200 I collect, no be ₦1,800", and the owner is too shy or too busy to chase people she sees every day. ₦500 here and ₦1,800 there quietly becomes her restock money.

Bookkeeping apps expect typing, categories and dashboards. Mama Tolu has one free hand and a queue of customers.

### What it does
1. **Talk to log.** Tap the yellow button and speak. Gemini returns a typed draft (customer, items, amount, due date). Nothing is saved until she taps the tick.
2. **Who owe me.** One big total, everyone sorted by how late they are, late amounts circled in red biro. Search, filter by Late or Paid, and see how much came back this week.
3. **Remind am.** Soft, Normal or Firm, in the customer's language, built from fixed templates that greet first, name the items, never shame and thank last. One reminder every three days. After 8pm it asks if it can wait till morning. It opens WhatsApp from her own number. It never sends by itself.
4. **Receipt link.** The customer sees exactly what they took and when, can listen to it in a Nigerian voice, and can tap "This no correct" to dispute with the original note as evidence.
5. **E don pay.** Cash or transfer, partial payments applied to the oldest debt first, and a green DON PAY stamp when the page clears.
6. **Gbese Agent.** Each morning it reads the ledger, decides who to remind, picks the tone from their history and explains why in one line. She approves each one.
7. **Scan the old book.** A photo of a handwritten page becomes editable draft lines.
8. **Works on bad network.** Voice notes queue on the phone and become drafts when data returns.
9. **Credit record.** The book turns daily entries into a 90-day credit record: credit given, share repaid, share paid by the due day, average days to repay, money at risk, month by month. She can share it with a lender or cooperative as text, or save it as a PDF. Informal shops are refused loans for having no records; this one builds itself.
10. **Know who to trust.** Each customer gets a payment habit from their own history ("Pays on time", "Sometimes late", "Often late"). Before new credit goes to someone already late, the confirm card shows a credit check. It never blocks her; she decides.
11. **Pay from the reminder.** Every reminder now says the customer can pay by card or transfer from the receipt link, which opens Paystack checkout (test mode) and clears the debt through a verified webhook.

### How it works (Execution)
Next.js App Router PWA, TypeScript, Postgres with Drizzle. Money is always integer kobo, and balances are worked out from entries minus payments, so they cannot drift. Gemini hears audio and reads photos with a JSON schema, checked with Zod. Spitch or YarnGPT read entries and receipts back in Nigerian voices. Paystack test mode with an HMAC-checked webhook. A daily cron prepares agent drafts. Every customer query in remote mode is scoped to the signed-in shop.

33 unit tests cover payment allocation, totals, reminders and parsing. 10 Playwright flows run the whole shop loop at phone size, including a 320px phone.

### Design
It looks like the exercise book she already trusts: cream ruled paper, a red margin, blue biro handwriting, Big Shoulders totals like Lagos signage, and danfo yellow used only for "talk". Every font was rebuilt so the ₦ sign and Yorùbá tone marks render in the real typeface. Controls are at least 48px. Reduced motion is respected.

### Honest limits
Paystack is in test mode and moves no money. WhatsApp opens a draft; delivery is not confirmed. The demo book uses made-up customers. Native-speaker review of the Hausa and Igbo templates is still outstanding.

### What's next
WhatsApp Cloud API with customer consent, live Paystack and POS reconciliation, native-speaker review of every template, and a 10-shop pilot in Yaba.

### Credits
Next.js, React, TypeScript, Tailwind CSS, Motion, Drizzle ORM, PostgreSQL (Neon), Zod, iron-session, bcryptjs, nanoid, Google Gemini API, Spitch and YarnGPT speech, Paystack (test mode), Vercel. Fonts: Big Shoulders Display, Caveat and Familjen Grotesk (SIL Open Font License, via Fontsource). Testing: Vitest and Playwright. AI tools: Claude Code helped with UI fixes, testing and this write-up.

---

## 3. X post

> Every kiosk in Nigeria keeps a notebook of who owes them. Pages tear, people forget, money disappears.
>
> Gbese Book: talk in Pidgin, Yorùbá or English, and it writes the debt, reminds the customer politely on WhatsApp, and stamps DON PAY when they pay.
>
> Built for #zurahack @zura_hack
> Live: https://gbese-book.onrender.com
> Code: https://github.com/Michvista/GbeseBook

Attach the video, post from your own account, pin it, then paste the post link into the workspace.

---

## 4. Video plan (1:55 max, vertical, captions burned in)

Most people watch X muted, so every spoken line needs a caption. Use CapCut royalty-free music only.

| Time | Picture | Caption / voice |
| --- | --- | --- |
| 0:00 to 0:08 | Your hands flipping a real debt notebook (cover customer names) | "Every shop in Nigeria has this book." |
| 0:08 to 0:18 | Push in on a messy page. Text card with the real unpaid total from that book | "Pages tear. People forget. In this one book: ₦[real number]." |
| 0:18 to 0:26 | Landing page, tap "E don pay": the stamp slams (recording 0:00 to 0:08) | "So we gave the book ears." |
| 0:26 to 0:48 | Real phone, your thumb on the yellow button, say the Iya Bisi line live, draft appears, tap the tick | "Iya Bisi collect two Indomie and Peak, eighteen hundred, she go pay Friday." |
| 0:48 to 1:02 | Home total and red circles, open Mama Nkechi, Remind am, Soft tone (recording ~0:10 to 0:25) | "No begging. A polite reminder from her own number, in their own language." |
| 1:02 to 1:20 | Receipt page on a second phone, then E don pay and the DON PAY stamp (recording ~0:25 to 0:40) | "The customer sees exactly what they took. When they pay, the book updates itself." |
| 1:20 to 1:30 | Today page: agent cards with their one-line reasons | "Every morning it tells her who to remind, and why. She approves each one." |
| 1:30 to 1:40 | Scan: sample page becomes three lines (recording ~0:48 to 0:58) | "Already have a book? Snap it." |
| 1:40 to 1:55 | End card: Gbese Book, Team Win, live URL, "Pidgin · Yorùbá · Hausa · Igbo · English" | "Gbese Book. Your book remembers, so you don't have to beg." |

Before filming: dismiss Tolu's guide, use Chrome on your phone at normal zoom, turn on Do Not Disturb, and do one full run first so the demo data is fresh (open the landing page in a private tab to reset it).

---

## 5. Final checklist

- [ ] Merge the `claude/hackathon-project-ui-fixes-wamgbq` branch into `main` so the live site has today's fixes
- [ ] Open the live URL in an incognito window on your phone and try one real photo in Scan book (the Gemini key only exists on the server)
- [ ] Record your voice and real-notebook shots, edit with the screen recording, keep it under 2:00
- [ ] Post on X with #zurahack and @zura_hack, pin it
- [ ] zura.com.ng/hackathon/beta-edition: log in, workspace, Fintech track, paste repo, X post and description, press Submit
- [ ] Re-check that the repo and post are public in an incognito window
