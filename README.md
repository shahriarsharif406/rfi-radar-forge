# RFI Radar for Jira

Every late construction RFI has a price tag. Jira shows it and drafts the answer.

RFI Radar turns Jira issues labelled `rfi` into a cost board, a 3D "ripple" of the trades each late answer blocks, and an AI-assisted reply that cites the specification.

## What it does
- **RFI Radar board** (Apps menu): total exposure = days late x daily cost, worst first.
- **RFI Ripple** (Apps menu): a 3D view of the trades a late RFI knocks on to, with estimated cost. Drag to rotate.
- **Issue panel**: on any RFI, drafts the answer from your Confluence specification pages with a section citation, flags when two sections disagree, and posts only after a person clicks *Approve and post*.
- **Rovo agent "RFI Radar"**: ask "What does CLSD-6 cost us and what should we answer?".
- **Hourly alerts**: a comment when an open RFI becomes due-soon or late.

## Try it in 60 seconds
1. Install the app on a Jira site, open **Apps > RFI Radar**.
2. Click **Load demo data**. It creates six sample RFIs and, if Confluence is present, a sample specification page (all original text).
3. Open **RFI Ripple**, then open CLSD-6 and use the RFI Radar panel.
No Rovo or Confluence? The board, ripple, panel and approval still work; the draft then uses the built-in sample spec and a rule-based matcher.

## How an RFI is stored
Label `rfi`, a standard due date, and an issue property `rfi` = `{ dailyCost, trade, spec }`. The daily cost is an assumption you edit per RFI.

## Technology
Forge: `jira:globalPage` (UI Kit board and Custom UI ripple), `jira:issuePanel`, `rovo:agent` with `action`, `scheduledTrigger`. Scopes: Jira work, Confluence content read/write. Core logic in `src/core` has unit tests: `npm test`.

## Limits
Cost shares in the ripple are stated assumptions (`src/core/ripple.js`). The draft is evidence plus a template, never auto-sent.
