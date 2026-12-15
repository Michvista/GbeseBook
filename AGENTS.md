# Gbese Book — Team Win

## Commands
- `npm run dev`: local Next.js app.
- `npm run build`: production build and type validation.
- `npm run lint`: ESLint.
- `npm test`: domain unit tests (money allocation, reminders, demo parsing).
- `npm run test:e2e`: Playwright phone-viewport flows.
- `npm run db:generate` / `db:migrate`: Drizzle migrations when `DATABASE_URL` is set.

## Architecture
- Next.js App Router + TypeScript + Tailwind v4.
- `src/lib/types.ts`: shared domain contracts; money is always integer kobo.
- `src/lib/domain.ts`: pure ledger calculations and message templates.
- `src/components` + `src/components/ledger-provider.tsx`: notebook UI and local-first demo store.
- `src/app/api`, `src/lib/server`, `src/db`: production Postgres/Gemini/Paystack/TTS integrations.
- Demo mode is explicit and works without secrets. Remote mode is enabled with `NEXT_PUBLIC_APP_MODE=remote` and requires Postgres/session setup.

## Design
Follow `DESIGN.md`: Nigerian exercise-book paper, red margin, biro writing, danfo-yellow talk action, green payment stamp. Do not introduce generic SaaS cards, gradients, glass effects or component-kit styling. Mobile targets must remain thumb-friendly and accessible. Honour reduced motion.

## Safety and honesty
Never commit secrets. All customer mutations are scoped to the session shop in remote mode. Paystack webhooks must verify the raw-body HMAC before writes. AI output is always confirmed by the owner; reminders never auto-send. Label sample/transcribed/demo behaviour accurately and do not claim an external action succeeded unless confirmed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
