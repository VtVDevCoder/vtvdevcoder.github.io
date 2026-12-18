# Links and URL parameters

Reference for building links to the site. Base: `https://vtvdevcoder.github.io`. Every parameter is optional; a page
without parameters opens as described under "When absent". `scripts/check-site.mjs` (M22) fails if the code reads a
URL parameter that is not listed in the "Parameters" table below.

## Public paths

| Path | What it is |
|---|---|
| `/` | Portfolio home (EN/PT/ES, recruiters and clients) |
| `/story/` | Interactive story and résumé |
| `/negocios/` | Page for small local businesses (pt-BR): demos, price, WhatsApp |
| `/shop/` | Online store demo (linen clothing or semi-jewellery) |
| `/booking/` | Booking demo (barber, salon, nails, pet grooming, lashes and skin care) |
| `/booking/admin/` | Booking demo: the owner's view |
| `/menu/` | Digital menu demo (burgers, pizza, açaí, snacks and lunch boxes) |
| `/menu/garcom/` | Digital menu: waiter panel |
| `/menu/balcao/` | Digital menu: counter panel |
| `/menu/balcao/qr/` | Digital menu: printable table QR codes |
| `/onigloo/` | Client project copy (Onigloo) |
| `/outcortex/` | Client project copy (OutCortex) |
| `/Aegon-Strahlend-Resume.pdf` | Résumé, English |
| `/Aegon-Strahlend-Curriculo.pdf` | Résumé, Portuguese |
| `/Aegon-Strahlend-Curriculum-ES.pdf` | Résumé, Spanish |

## Parameters

| Parameter | Pages | Values | When absent |
|---|---|---|---|
| `src` | every page | **Free text.** Recorded in the analytics sheet as the visit's source, cleaned (lowercase, letters, digits and hyphens, up to 32 characters) and never dropped. Known aliases expand, alone or as a prefix: `ig`/`insta` → `instagram`, `li` → `linkedin`, `yt` → `youtube`, `fb` → `facebook`, `wa` → `whatsapp`, `gh` → `github`, `tw` → `x` (so `ig-story` → `instagram-story`, `wa-condominio` → `whatsapp-condominio`). Any other value is kept as written, e.g. `priscila-cilios`. Removed from the address bar after it is read; the other parameters stay. | Source from the referrer (`instagram`, `google`, …) or `direct`; inside the site the first page's source is kept. |
| `p` | every page | **Person link.** A label for the person who receives the link (`?p=padaria-do-joao`), cleaned like `src`. Kept in that browser (localStorage) and sent as `person` with every later visit, even without the parameter (e.g. back through the Instagram bio); a newer `?p=` replaces it; removed from the address bar. A forwarded link labels whoever opens it: the `visitor` column shows it is another device. On a test device (`teste…`) the visit stays a test. | No label. |
| `src=teste-…` | every page | Any source starting with `teste` is test traffic (left out of the sheet's summary tabs). It also marks this browser as a test device: every later visit from it is recorded with that source, even through a real link. | — |
| `utm_source` | every page | Same as `src` (read when `src` is missing). `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` are only removed from the address bar. | As `src`. |
| `nicho` | `/booking/`, `/menu/`, `/shop/` (and their inner pages) | A slug from "Niche slugs" below. Wins over the visitor's saved choice and becomes it. Unknown slugs are ignored. | The visitor's saved choice, else the page's default niche (barbearia, hamburgueria, roupas). |
| `nome` | `/booking/`, `/menu/`, `/shop/` (and their inner pages) | The business name shown at the top, as in "Ver com a minha marca": plain text, up to 40 characters, saved on the device. Never sent to the analytics or anywhere else. | The visitor's saved name, else the demo's own brand. |
| `mesa` | `/menu/` | Table number `1`–`10` (printed QR codes use it). | No table: delivery or pick-up. |
| `q` | `/shop/search/` | Search text. | Empty search. |
| `id` | `/shop/order/` | Order number of an order placed on this device. | "Order not found". |
| `a` | `/onigloo/area.html` | Area: `health`, `finance`, `psychology`, `immigration`, `leadership`, `tech`, `business`, `education`; or feature: `portfolio`, `skills`, `experts`, `networking`, `learning`, `share`. | "Area not found". |
| `role`, `area` | `/onigloo/signup.html` | `role=instructor`; `area` as above, pre-selected. | Learner, no area. |
| `next` | `/onigloo/login.html` | Page of the copy to return to after logging in (`name.html`, optional query). | The account page. |
| `relevo` | `/`, `/404.html` | TEMP owner test: `relevo=20` shows a lighter dark relief. Remove with the switch. | Normal relief. |

Language and theme are not URL parameters: they follow the browser and the visitor's own choice on the page.

### Niche slugs

| Page | Slug | Opens |
|---|---|---|
| `/booking/` | `barbearia` | Navalha Barbearia |
| `/booking/` | `salao` | Studio Íris Beleza |
| `/booking/` | `unhas` | Ateliê Bia Nails |
| `/booking/` | `pet` | Patas & Bolhas Pet |
| `/booking/` | `cilios` | Lari Lash & Estética (lashes, brows, skin care) |
| `/menu/` | `hamburgueria` | burger bar |
| `/menu/` | `pizzaria` | pizzeria |
| `/menu/` | `acai` | açaí (pick-up and delivery only) |
| `/menu/` | `salgados` | Sabor de Casa (snacks, lunch boxes, cakes to order; pick-up and delivery only) |
| `/shop/` | `roupas` | Sal & Linho (linen clothing) |
| `/shop/` | `semijoias` | Lume Semijoias |

## Link per prospect (copy and edit)

One `src` per person, so the sheet shows what each one did. Write the name with `%20` for spaces.

```
https://vtvdevcoder.github.io/negocios/?src=priscila-cilios
https://vtvdevcoder.github.io/booking/?src=priscila-cilios&nicho=cilios&nome=Studio%20Priscila
```

More examples:

```
https://vtvdevcoder.github.io/menu/?src=dona-ana-salgados&nicho=salgados&nome=Salgados%20da%20Ana
https://vtvdevcoder.github.io/shop/?src=marcia-lencois&nicho=roupas&nome=Cama%20da%20Marcia
https://vtvdevcoder.github.io/shop/?src=julia-semijoias&nicho=semijoias&nome=Julia%20Acessorios
https://vtvdevcoder.github.io/negocios/?src=wa-condominio
```

## Person links (one per prospect or client)

`src` says the channel, `p` says who received the link. Examples, one per main page:

```
https://vtvdevcoder.github.io/negocios/?src=whatsapp&p=<nome-do-negocio>
https://vtvdevcoder.github.io/booking/?src=whatsapp&p=<nome-do-negocio>&nicho=cilios
https://vtvdevcoder.github.io/menu/?src=whatsapp&p=<nome-do-negocio>&nicho=salgados
https://vtvdevcoder.github.io/shop/?src=whatsapp&p=<nome-do-negocio>&nicho=semijoias
https://vtvdevcoder.github.io/?src=whatsapp&p=<nome-do-negocio>
```

## Owner's test links (keep these)

Any source starting with `teste` is a test. Open one of these once in each browser
you use (Firefox, Chrome, Instagram's in-app browser: send the link to yourself in a
DM and open it there, and WhatsApp's if you open links from it). From then on every
visit from that browser is recorded as `teste-dono`, even through the bio link, and
stays out of the sheet's summary tabs. Clearing the site's data undoes the mark:
open a test link again.

```
https://vtvdevcoder.github.io/?src=teste-dono
https://vtvdevcoder.github.io/negocios/?src=teste-dono
https://vtvdevcoder.github.io/shop/?src=teste-dono
https://vtvdevcoder.github.io/booking/?src=teste-dono
https://vtvdevcoder.github.io/menu/?src=teste-dono
https://vtvdevcoder.github.io/story/?src=teste-dono
https://vtvdevcoder.github.io/onigloo/?src=teste-dono
https://vtvdevcoder.github.io/outcortex/?src=teste-dono
```
