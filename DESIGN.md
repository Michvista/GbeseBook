# Gbese Book — design direction

## One strong idea
A Nigerian school exercise book that has learned to listen. The notebook is not decoration around a generic fintech dashboard; every important interaction happens on its paper, margin and ruled lines.

## Tokens
- **Paper** `#F4EEDC`: the working surface.
- **Rule** `#A9C1E0`: 32px horizontal writing guides.
- **Margin** `#D9473B`: overdue marks and the vertical exercise-book margin.
- **Biro** `#1F3A93`: customer entries and handwritten annotations.
- **Ink** `#151515`: primary type and decisive actions.
- **Danfo** `#F2B705`: reserved for the single talk action.
- **Stamp** `#1E7A46`: successful payments only.

## Type
Three faces only. Big Shoulders Display carries page titles and totals like hand-painted Lagos signage. Caveat is the biro, used only where a person would write by hand: customer names, notes and small kickers. Familjen Grotesk carries headings, labels, buttons and amounts. Naira amounts always use tabular figures.

## Layout
```text
Mobile                              Wide screen
┌──────────────────────┐           ┌─────────────┬─────────────┐
│ shop / language      │           │ shop header + total       │
│ PEOPLE OWE YOU       │           ├─────────────┼─────────────┤
│ ₦14,300              │           │ ruled names │ Today agent │
│ 3 don pass their day │           │ and amounts │ + next step │
├──────────────────────┤           │             │             │
│ red margin | entries │           │             │             │
│ biro names / amounts │           │             │             │
├──────────────────────┤           └─────────────┴─────────────┘
│      ( yellow )      │
└──────────────────────┘
```
The total is left-aligned with the ledger, not centred in a hero. On mobile, the 96px talk action sits within thumb reach. On wide screens, the agent plan uses the facing notebook page rather than becoming another floating card.

## Signature interaction
The green DON PAY stamp is the bold motion moment. Other motion communicates state: ink writes after transcription, overdue circles draw once, rows reorder when balances change, and the cover turns only after Open book. All effects respect reduced motion.

## UX rules
- One primary decision per sheet; safe actions remain visible while editing.
- Every AI result is a draft until the owner confirms it.
- No reminder sends itself. WhatsApp opening is described honestly, never as delivery.
- Minimum 48px controls (96px for talk), visible keyboard focus, labels and live status.
- Empty, offline, denied-microphone and missing-key states always offer a manual route.
- Demo data and simulated actions are labelled; no fabricated payment or voice success.

## Deliberate departures from common generated UI
No gradient hero, glass cards, generic icon grid, purple fintech palette, dashboard charts or repetitive rounded containers. The ruled paper and red margin provide structure instead of decorative card chrome. The one accent is danfo yellow and it always means “talk”.
