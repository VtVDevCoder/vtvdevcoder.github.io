# vtvdevcoder.github.io

Portfolio of Aegon Strahlend, published at https://vtvdevcoder.github.io/ (GitHub Pages, branch `main`).

## Checks

```bash
npm ci
npx playwright install chromium
npm run check:self-test   # proves every check can pass and fail
npm run check             # measures the site against docs/design.md (M1–M8)
npm run check -- --base-url=https://vtvdevcoder.github.io   # the live site
```
