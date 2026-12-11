# Future ideas

Good ideas postponed, with the reason. Each one gets its own design pass (problem, user, metrics, negative controls) before any code.

## Demo online shop (next stage, after the story player ships)

**Built** (2026-12-10, `/shop/`, design in `docs/design.md`). Kept here for the record.

Added 2026-12-10 by the owner. Postponed because the story player is unfinished; the owner set this as the next stage.

**What it does:** a portfolio demo of a professional niche online store (one segment, e.g. clothing; not a catch-all
marketplace) whose checkout sends the order to WhatsApp. It shows small-business clients the kind of shop they could
order. Not used in production; no payment methods.

**Why it fits:** small local clients are a target of the portfolio (`docs/design.md`), and "a shop that sends orders to
WhatsApp" is a common request from them.

**Screens wanted by the owner:** hero/home, categories, product listing, product page, cart, and every other screen a
real niche store has (to be listed and approved in the design pass).

**Added by the owner (2026-12-10, second message):**
- More screens: About (the shop's story: a fictional one, or one tied to the owner's own story), product page, checkout
  ("sale") screen, login, and the other usual store screens.
- Front-end only, no back-end: login, cart and orders live on the visitor's device.
- The only data collected: visit metrics (time on site, pages per visit, whether the visitor browsed or left at once).
- The owner supplies images or anything else on request.

**Constraints already known:** static (GitHub Pages), zero cost, fast and light, strong SEO as if it were real; the
same measured approach as the rest of the site (Lighthouse, M5–M8, analytics M9) plus SEO checks with negative controls.

**Open decisions (ask before building):**
- Niche (clothing or another) and the shop's fictional brand name.
- Where it lives: a sub-path of this site (like `/onigloo/`, `/outcortex/`) or its own repository.
- Product images: owner-supplied; they must be the owner's own or free to use, with no real brand shown.
- WhatsApp number for the order message: a fake demo number or the owner's, and a demo banner like the Onigloo copy
  so nobody places a real order.
- "Saved in cookies but not in the browser's memory" is contradictory (cookies are browser storage): choose
  localStorage (survives closing), sessionStorage (cleared when the tab closes) or cookies.
- Demo login: store only a display name/email on the device, never a password; demo banner on the login screen.
- Pages per visit and bounce need a per-visit random id in the analytics (today: v,type,path,src,seconds,target);
  a change to M9, no personal data.
- About story: fictional brand or tied to the owner's story.
- SEO metrics and thresholds (e.g. Lighthouse SEO score, structured data per product, sitemap, one URL per product).

## Booking as a subscription platform (the "north")

Added 2026-12-11 by the owner as a long-term direction, explicitly not for now.

**What it would be:** the booking demo turned into one platform that many businesses subscribe to, each with its own
page, agenda and brand.

**Why postponed:** it is a different business: server, accounts, billing, support and uptime cost money and time
before any client exists. First the static demo in the portfolio, then sell it to 2–3 real clients; only with them
paying does the platform make sense. Finish line that says the demo worked: real clients using it.

## Digital menu with WhatsApp ordering

Added 2026-12-11 (owner liked it alongside booking). Postponed: one new project at a time; booking comes first. Reuses
the booking engine (niche presets, brand preview) and the shop's WhatsApp order message.

