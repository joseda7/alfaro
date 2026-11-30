# CLAUDE.md

Guidance for working on this repository.

## Purpose

Alfaro sells t-shirts inspired by the album *Entrenando Paz*. On this site a visitor can:

1. **Add t-shirts to an order.** They pick a design, color, size and quantity, then press "add to order".
2. **See the order summary.** It shows each item, how many, and the total.
3. **Send a request to reserve the order.** This opens WhatsApp with a plain-text summary already written, addressed to the number that handles incoming orders (`CONFIG.whatsappNumber`).

This is **not an e-commerce site (yet)**. It tests the market: it measures how interested people are in the products and lets sales close over WhatsApp. So:

- No payments, accounts, backend, database, cart server or stock tracking.
- The WhatsApp message is the whole "checkout". Keep it plain text and easy for a person to read.
- The site's own wording says "reserve", never "buy" or "pay". Exception: the WhatsApp message is in the customer's voice and says "I'd like to buy these t-shirts"; the sale still only closes when the seller confirms on WhatsApp.
- The WhatsApp message carries only the order (greeting, items, total). The seller asks for name and address in the chat.

## Requirements

Every change must keep all of these true:

- **Beautiful, usable, easy to maintain.**
  - The UI is minimal and clean.
  - The site is easy to use and accessible: semantic HTML, keyboard navigation, visible focus, ARIA only where needed, alt text, `prefers-reduced-motion`.
  - The project structure and names are clear.
- **Responsive** on desktop, tablet and mobile.
  - Desktop is ≥ 900px wide and uses 3 columns: brand rail, shop, order.
  - Below 900px the brand rail becomes a top bar and the order becomes a bottom sheet.
- **One screen on desktop, tablets and landscape phones; never any horizontal scroll.**
  - There the app fills `100dvh`, and content that doesn't fit goes into dialogs or the mobile sheet, or is hidden through height-based media queries.
  - **Exception: phones held upright (≤ 599px wide, portrait) scroll vertically**, so the product photo can be shown big. The "Ver pedido" bar stays pinned to the bottom. Tapping the photo opens a full-screen zoom viewer.
  - Check short and landscape viewports too.
- **Works in all modern browsers, devices and operating systems.**
  - Build targets are `chrome90, edge90, firefox90, safari15, ios15`, set in `build.mjs`.
  - Don't use CSS or JS features those browsers lack.
- **Minimal files and dependencies.**
  - Plain HTML, CSS and JS. No framework and no runtime dependencies.
  - The only dev dependencies are `esbuild` and `html-minifier-terser`. Don't add a package unless it's truly necessary.
- **SEO friendly.** The build already produces all of these. Keep them working when you change things:
  - one static HTML page per language
  - `lang`, title and meta description
  - canonical and `hreflang` links
  - Open Graph tags
  - JSON-LD product list
  - `sitemap.xml` and `robots.txt`
- **The production build is minified.** `npm run build` minifies JS and CSS with esbuild and HTML with html-minifier-terser.
- **Spanish is the default language**, with Italian and English translations.
  - Spanish lives at `/`, Italian at `/it/`, English at `/en/`.
  - Every user-facing string lives in `src/i18n.js` and must exist in **all three** languages. The build fails on a missing key.

## Commands

```bash
npm install      # once
npm run dev      # build + local server on http://localhost:8000, rebuilds on save
npm run build    # minified production build in dist/
```

There are no tests or linter. Before you finish, run `npm run build` to confirm the build works.

## Structure

```
src/index.html   page template, rendered once per language by build.mjs
src/styles.css   all styles (tokens on :root; desktop first, mobile overrides in @media (max-width: 899px))
src/app.js       browser logic: picker, order (localStorage), WhatsApp message, mobile sheet, dialogs
src/config.js    settings shared by build and browser: WhatsApp number, price + bundle price, goal/raised, products, colors, fits (adult/kids sizes + colors), languages
src/i18n.js      translations (es, it, en) + format() helper for {placeholders}
build.mjs        build script: renders the template per language, bundles and minifies, writes sitemap/robots
assets/images/   brand/ (logo mark and letters), products/ (<color>_mockup_<design>.webp), ale.png
dist/            build output; git-ignored, never edit by hand
.github/workflows/deploy.yml   builds and publishes dist/ to GitHub Pages on every push to main
```

## Conventions

- **Edit `src/`, never `dist/`.**
- **Placeholders in `src/index.html`:**
  - `{{key}}` inserts escaped text, either a translation or a build variable.
  - `{{{key}}}` inserts raw HTML generated in `renderPage()` in `build.mjs`.
  - If a translation contains `{placeholders}`, fill them with `format()` in `build.mjs` (or `app.js` for strings built at runtime). Never show a raw `{goal}` to visitors.
- **Day-to-day content changes go in `src/config.js`:** prices, the goal and amount raised, product list, WhatsApp number, donation link.
  - Product image file names must match the design and color ids.
  - **Fits (Adults | Kids):** `CONFIG.fits` lists each fit's sizes and colors. Same price and bundle deal for both; adults and kids count together towards the bundle. Order lines store `fit` (lines saved without it count as adult). Kids photos are `assets/images/products/kids/<color>_mockup_<design>_kids.webp`; while one is missing the adult photo is shown and the build prints a warning.
- **Show money with `Intl.NumberFormat`** using the page's locale and `CONFIG.currency`. Don't hard-code currency strings.
- **CSS:**
  - Use the existing tokens (`--ink`, `--muted`, `--line`, `--surface`, `--radius`, `--gutter`…) and the BEM-style class names (`block__element--modifier`).
  - Put mobile changes inside the existing `@media (max-width: 899px)` block.
- **Images:** set `width`/`height`. Use `loading="lazy"` for anything that isn't the first thing visible.
- **Keep changes small and in the existing style.** When the request is a visual tweak, change only what was asked.
