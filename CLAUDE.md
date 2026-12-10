# vtvdevcoder.github.io

Portfolio of Aegon Strahlend, served by GitHub Pages from `main`. State and next steps: `docs/STATUS.md`; decisions and
metrics: `docs/design.md`. Every change passes `node scripts/check-site.mjs` (and its self-test) before merging.

## Instagram (@aegon.dev)
Content about this project is built in the `VtVDevCoder/instagram-dev` repo, never here. Its goal: engage and sell the owner.
- When a change ships something visible or a hard problem gets solved, add one line to `docs/instagram-brief.md`:
  `YYYY-MM-DD | what shipped | the proof (number, before/after, screenshot path) | why a client would care`.
- Good material: before/after numbers, a measured result, a tricky bug and its fix, a moment that looks good on a phone.
- Weak material: "new feature" with no proof, internal refactors with no visible effect.
- Never commit Instagram media, tokens or captions here. When the owner asks for a post, open instagram-dev and
  run its `instagram-dev-manager` skill with the brief line.
