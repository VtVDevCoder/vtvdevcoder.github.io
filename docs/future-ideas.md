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

## Digital menu with WhatsApp ordering — BUILT 2026-12-11 (see `docs/design.md`, Digital menu)

**Real version across devices — only with a paying restaurant (owner, 2026-12-11):** the demo runs on one device
(no server, data in the browser). A real restaurant needs a server (orders and tables shared live between the
customers' phones, the waiters' phones and the counter PC), staff login, and the table tied to the customer's phone so
that a photo of the QR code cannot be used to order from outside. Postponed: paid hosting and support; build it for
the first paying client.

### Original plan

Added 2026-12-11 by the owner: "faça o plano, não precisa criar nada; quando terminar o agendamento, me lembre do
cardápio". Plan only; no code until the booking demo ships. **Reminder rule:** when the booking demo is released, the
next message to the owner opens with this project before anything else is started.

**Problem:** small food businesses (restaurant, snack bar, pizzeria, açaí shop, bakery/confectionery) take orders by
WhatsApp with a PDF or photo menu: prices are out of date, customers ask the same questions, orders arrive incomplete
(no address, no size, no payment method) and staff copy them by hand.

**What it does:** a portfolio demo of a phone-first digital menu: categories, items with photo, price and options
(size, extras, "no onion" notes), a bag, and an order that goes to WhatsApp complete (items, options, total, delivery
or pickup, address, payment, change for cash). Open/closed by opening hours. Same "see it with your brand" trigger as
the booking demo: pick the niche, type the name, ready-made palettes, no login, then "I want this for my business".

**Reuses:** the booking engine's niche presets and brand preview; the shop's cart, WhatsApp order message, order
e-mail (`assets/portfolio-email.js`) and M15-style flow checks.

**Niche presets to consider:** burger/snack bar, pizzeria (half-and-half pizza is the classic hard case), açaí
(build-your-own with paid toppings), bakery/confectionery (orders for a date), restaurant lunch plate (dish of the day).

**Screens (draft):** menu home with categories and search; item sheet with options; bag; checkout (delivery/pickup,
address with postcode lookup, payment, change); order sent; "closed now, opens at…" state.

**Metrics to define in its design pass (each with a negative control):** order message carries every item, option
and the total; item with required option cannot be added without it; closed hours block ordering; menu first view
loads fast on a phone (Lighthouse mobile ≥ 90); brand preview applies in ≤ 1 s; "I want this" clicks per visit in
analytics.

**Table QR codes (owner, 2026-12-11):** the owner prints one QR code per table; it opens the menu with the table
in the link (e.g. `?mesa=7`). A dine-in customer scans it, orders from the phone, and the order reaches the owner
already tagged with the table ("Mesa 7: 2× X-burger…"), so the owner knows which table asked for what. To settle in
the design pass: where the table order goes (WhatsApp like delivery orders, or an owner's view like the booking
demo's, listing open orders per table); a printable sheet of QR codes for N tables in the owner's view; dine-in skips
address and delivery fee; a table link cannot be typed into another table's number by mistake (show the table on
every screen and in the order). Candidate metric: an order placed from `?mesa=7` carries "Mesa 7" in the message
and in the owner's view (fixture: table dropped).

**Open decisions (ask in its design pass):** which niches in v1; delivery fee by distance, by neighbourhood or flat;
show "most ordered"; photos source (Pexels, as the shop).
