# Gbese Book — Team Win

Your shop's debt notebook, but it listens, remembers, and reminds. Gbese Book is a mobile-first ledger for Nigerian kiosks and market shops. Owners can review debts, record payments, prepare polite WhatsApp reminders, share private receipt links, and keep separate books for multiple shops.

Live demo: https://gbese-book.onrender.com · Demo video: [X POST URL] · Write-up: [SUBMISSION.md](SUBMISSION.md)

| Talk am | Who owe me | Remind am | DON PAY |
| --- | --- | --- | --- |
| ![Landing page with the notebook preview](docs/screenshots/01-landing.png) | ![Home: total owed, late customers circled](docs/screenshots/02-who-owe-me.png) | ![Reminder preview in three tones](docs/screenshots/03-reminder.png) | ![Payment stamp](docs/screenshots/04-don-pay-stamp.png) |

| Customer receipt | Gbese Agent | Scan the old book |
| --- | --- | --- |
| ![Public receipt marked paid](docs/screenshots/05-receipt.png) | ![Agent drafts with reasons](docs/screenshots/06-gbese-agent.png) | ![Scan review with editable lines](docs/screenshots/07-scan-review.png) |

## Run the demo

```bash
npm install
npm run dev
```

Keep `NEXT_PUBLIC_APP_MODE=demo` for a local demo. The sample ledger uses synthetic data; the demo PIN is `1234`. Demo payments are simulated and move no money. A reminder opens WhatsApp with a draft; it does not confirm delivery.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- Gemini structured output for audio-to-ledger drafts (`POST /api/hear`)
- Drizzle ORM and PostgreSQL for remote mode
- Motion for small, state-led interactions
- A paper notebook visual system with Pidgin-first copy and Pidgin, Yorùbá, Hausa, Igbo, and English options

## Remote setup

Remote mode requires a PostgreSQL database and a random session secret of at least 32 characters. Configure server-only variables in `.env.local`; never expose secret keys through `NEXT_PUBLIC_` variables.

```env
NEXT_PUBLIC_APP_MODE=remote
NEXT_PUBLIC_APP_URL=https://your-demo.example
DATABASE_URL=
SESSION_SECRET=
CRON_SECRET=
GEMINI_API_KEY=
GEMINI_MODEL=
```

The multi shop schema change is in [`drizzle/0001_multishop.sql`](drizzle/0001_multishop.sql). Back up the database and apply that SQL before deploying the updated remote shop routes. It removes the old unique constraint on shop phone numbers so the same phone/PIN can own several shop books.

## Current implementation status

See [Feature status](FEATURES.md) for the build-document and roadmap checklist, including remaining work and live-service limitations.

- The local demo includes sample ledgers, multiple shop books, customer balances, reminders, receipt pages, dispute drafts, agent reminder drafts, voice-entry practice and notebook-scan practice.
- Remote voice parsing and handwriting reading return drafts. The shop owner checks every name and amount before anything is saved. YarnGPT speech receives the selected Pidgin, Yorùbá, Hausa, Igbo, or English language.
- The credit record (`/book/report`) summarises the last 90 days from the shop's own entries: credit given, share repaid, share paid by the due day, average days to repay and money more than two weeks late. It can be shared as text or saved as a PDF. It is labelled as a summary of the shop's records, not a credit score.
- Each customer page shows a payment habit worked out from their history, and the voice confirm card shows a credit check before more credit goes to someone already late. Neither blocks the owner.
- Reminder messages tell the customer they can pay by card or transfer from the receipt link.
- Remote cash and transfer records are supported. The hosted Paystack checkout and signed webhook are implemented, but the configured key is **test mode**: it cannot collect real money. Live collection needs an activated Paystack account, live secret and webhook signing secret, matching live-mode settings, and the public `/api/paystack/webhook` URL configured in Paystack.
- Speech playback is server-routed through Spitch when `TTS_PROVIDER=spitch` (YarnGPT is also supported). Calls may spend provider credits; the phone voice is the fallback. No provider key is sent to the browser.
- Voice notes are kept in an on-device IndexedDB queue. On browsers that support Background Sync, the service worker can prepare a draft after the app closes; otherwise it resumes when the owner reopens the app. A draft never enters the ledger without the owner's review and confirmation.
- Hausa and Igbo are available in language choices and parsing prompts. Human review is still required, especially for handwritten text and mixed-language voice.
- The daily Vercel route at `/api/cron/daily` now creates idempotent agent reminder drafts for each shop. It never sends messages; it needs `CRON_SECRET` and a deployed Vercel cron.
- The Agent page has an on-demand seven-day voice summary. It plays on tap; automatic Sunday delivery is not configured.
- Shop books can be kept separate under one login, and different shop accounts can join a market association by invite. Chairs and members see shop-level customer counts and outstanding totals; customer names, phone numbers and entries remain private to each owner.
- WhatsApp Cloud API delivery is not configured. Automatic delivery needs a Meta WhatsApp Business account, phone-number ID, access token, approved utility template, customer consent, delivery-status webhook, and an owner-enabled schedule. Current WhatsApp links remain honest drafts.
- The supplied Neon database has the app tables. Older databases need the SQL migration above before same-phone multi shop accounts work. POS auto-reconciliation and live payment collection are deferred by request. A 10-shop Yaba pilot requires real shop owners and their permission; the demo data is synthetic.

## Zura Hack submission checklist

Based on the event rules supplied for Zura Hack: Beta Edition:

- Select the Fintech and payments track in the Zura workspace.
- Connect Discord from the event page so the team receives the Builder role.
- Keep the public repository, setup instructions, screenshots, credits, write-up, and live demo link available to judges.
- Publish a public demo video of two minutes or less on X with `#zurahack` and tag `@zura_hack`; paste the post link into the workspace and press Submit.
- Keep the repository and post public until winners are announced.
- Submission closes Dec 20, 2026 at 11:59 pm WAT. Team Win's internal freeze is Dec 19 at 11:00 pm WAT.

This repository is public and intended to remain available to judges through the winner announcement. Keep commits truthful and dated when the work is done; do not backdate commits.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm test
npm run test:e2e
npm run test:pwa-sync
npm run test:remote-association
```

`test:pwa-sync` exercises the service worker's offline queue handler with no open app pages. `test:remote-association` requires a remote-mode server on `localhost:3000` and `DATABASE_URL`; it creates synthetic shops and ledger rows, verifies group access and shop isolation, then removes those records.

## Credits

Next.js, React, TypeScript, Tailwind CSS, Motion, Drizzle ORM, PostgreSQL, Zod, iron-session, bcryptjs, nanoid, Google Gemini, Spitch or YarnGPT (depending on server configuration), Paystack (test mode) and Vercel. Fonts: Big Shoulders Display, Caveat and Familjen Grotesk under the SIL Open Font License, taken from Fontsource with the latin and latin-ext subsets merged so the naira sign and Yorùbá marks render in each face (ọ and ẹ were added to Caveat from its own dot-below accent). Testing: Vitest and Playwright. The installed UI guidance skills are `frontend-design`, `vercel-react-best-practices`, `react-best-practices` and `web-design-guidelines`. AI tools: Claude Code helped with UI fixes, testing and the write-up.
