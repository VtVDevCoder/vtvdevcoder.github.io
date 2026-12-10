# Status

Phase: **spec** — metrics proposed, waiting for owner approval.

## Done
- 2026-12-10: inventory of pinned sections on `/`, `/onigloo/`, `/outcortex/`; baseline page length and Lighthouse (see `docs/design.md`).

## Next
1. Owner approves metrics M1–M8 and the open decisions below.
2. Write `scripts/check-site` (Playwright + Lighthouse) with negative-control fixtures; it must fail on today's `main`.
3. Decide content: what stays on `/`, what moves to a secondary page, what is removed.
4. Implement; checks must pass.

## Open decisions
- Ban every pinned stage, or only ones that move content sideways.
- How to label Onigloo/OutCortex (not commissioned).
- Language for small local clients.
- Run checks in CI (GitHub Actions) or locally only.
