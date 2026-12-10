# Future ideas

Good ideas postponed, with the reason. Each one gets its own design pass (problem, user, metrics, negative controls) before any code.

## Demo online shop (next stage, after the story player ships)

Added 2026-12-10 by the owner. Postponed because the story player is unfinished; the owner set this as the next stage.

**What it does:** a portfolio demo of a professional niche online store (one segment, e.g. clothing; not a catch-all
marketplace) whose checkout sends the order to WhatsApp. It shows small-business clients the kind of shop they could
order. Not used in production; no payment methods.

**Why it fits:** small local clients are a target of the portfolio (`docs/design.md`), and "a shop that sends orders to
WhatsApp" is a common request from them.

**Screens wanted by the owner:** hero/home, categories, product listing, product page, cart, and every other screen a
real niche store has (to be listed and approved in the design pass).

**Constraints already known:** static (GitHub Pages), zero cost, fast and light, strong SEO as if it were real; the
same measured approach as the rest of the site (Lighthouse, M5–M8, analytics M9) plus SEO checks with negative controls.

**Open decisions (ask before building):**
- Niche (clothing or another) and the shop's fictional brand name.
- Where it lives: a sub-path of this site (like `/onigloo/`, `/outcortex/`) or its own repository.
- Product images: owner-supplied; they must be the owner's own or free to use, with no real brand shown.
- WhatsApp number for the order message: a fake demo number or the owner's, and a demo banner like the Onigloo copy
  so nobody places a real order.
- SEO metrics and thresholds (e.g. Lighthouse SEO score, structured data per product, sitemap, one URL per product).
