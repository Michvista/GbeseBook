# Gbese Book feature status

This list follows the build document and the later roadmap. Demo records are synthetic.

| Feature | Current state |
| --- | --- |
| Talk to log a debt or payment | Recording, draft review and explicit save are implemented. Gemini is the primary reader, with Spitch transcription as a fallback. Live transcription can fail when providers are unavailable. |
| Outstanding balances and customer pages | Implemented, including partial payments and paid stamps. |
| Reminders | Three tones and five language choices, a preview, cooldown and a WhatsApp draft link are implemented. Opening WhatsApp does not confirm delivery. |
| Public receipts and disputes | Receipt pages and customer corrections are implemented. Remote entries retain the transcript; original recordings are currently retained for demo entries only. |
| Voice reminders | Receipt and entry read-back use the speech provider or the device voice fallback. |
| Scan an old page | Photo and practice flows return editable drafts. A sample live scan returned two lines. |
| Gbese Agent | The remote agent can use Gemini function calls to review overdue customers and prepare or defer drafts. Ledger rules remain the fallback. Daily cron and manual runs prepare drafts without sending messages. |
| Offline voice | IndexedDB queues recordings. Background Sync can prepare drafts on supported browsers. Other browsers resume when the app opens. Native closed-app scheduling still needs a device check. |
| Languages | Pidgin, Yorùbá, Hausa, Igbo and English are available for voice and reminder choices. The guide and weekly summary have language-specific wording. Most app screens still use Pidgin or English. Native-speaker review remains outstanding. |
| Multiple shops and associations | Separate books and invite-based groups show shop-level totals. A real two-owner session test remains outstanding. |
| Weekly voice summary | Generate, listen, download or share a voice note on demand from Today. Automatic Sunday delivery is not configured. |
| WhatsApp Cloud delivery and replies | Not implemented. Current reminders open WhatsApp for owner approval. Cloud delivery needs a business account, approved templates and a separate consent and delivery workflow. |
| Payments | Manual cash and transfer records work. Paystack test mode does not move money. Live payments and POS reconciliation remain deferred. |
| Yaba pilot | Not run. Recruit shop owners with permission and measure outcomes using real notebooks. |

## Local checks

Run `npm run test:e2e`, `npm run lint` and `npm run build` for the application checks. The browser suite uses demo data and mocked voice responses for repeatability. Provider availability and native device behavior require separate live checks.
