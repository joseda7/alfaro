/**
 * Build script: renders src/index.html once per language and minifies everything into dist/.
 *
 *   npm run build   → production build in dist/
 *   npm run dev     → build, serve dist/ on http://localhost:8000 and rebuild on changes
 *
 * Template placeholders:
 *   {{key}}   escaped text (build variable or translation from src/i18n.js)
 *   {{{key}}} raw HTML generated below
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { minify } from 'html-minifier-terser';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const DEV = process.argv.includes('--dev');
const BROWSER_TARGETS = ['chrome90', 'edge90', 'firefox90', 'safari15', 'ios15'];

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Re-import config and translations on every build so dev mode picks up edits.
const loadModule = async (file) => import(`${pathToFileURL(join(SRC, file)).href}?t=${Date.now()}`);

function renderTemplate(template, text, raw) {
  return template
    .replace(/\{\{\{(\w+)\}\}\}/g, (_, key) => {
      if (!(key in raw)) throw new Error(`Missing raw placeholder: {{{${key}}}}`);
      return raw[key];
    })
    .replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!(key in text)) throw new Error(`Missing placeholder: {{${key}}}`);
      return escapeHtml(text[key]);
    });
}

function renderPage({ CONFIG, productImage, I18N, format }, template, language, version) {
  const t = I18N[language.code];
  const isDefault = language.code === CONFIG.languages[0].code;
  const base = isDefault ? '' : '../';
  const pageUrl = (code) => CONFIG.siteUrl + (code === CONFIG.languages[0].code ? '' : `${code}/`);
  const money = (amount) =>
    new Intl.NumberFormat(language.locale, {
      style: 'currency',
      currency: CONFIG.currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  const colorName = (id) => t[`color_${id}`];
  const firstProduct = CONFIG.products[0];
  // Nothing raised yet: invite the first supporters instead of showing "0 € of …".
  const firstSupporters = CONFIG.raised <= 0;
  const progressText = firstSupporters
    ? format(t.progressGoal, { goal: money(CONFIG.goal) })
    : format(t.impactProgress, { raised: money(CONFIG.raised), goal: money(CONFIG.goal) });
  // "diciembre de 2027" / "dicembre 2027" / "December 2027"
  const goalDate = new Intl.DateTimeFormat(language.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${CONFIG.goalBy}-01T00:00:00Z`));
  const progressPercent = Math.min(100, (CONFIG.raised / CONFIG.goal) * 100);

  const gallerySlides = CONFIG.products
    .map(
      (product, i) => `
      <li class="gallery__slide" data-product="${product.id}" aria-roledescription="slide" aria-label="${escapeHtml(product.name)}">
        <img src="${base}${productImage(product.id, CONFIG.defaultColor)}" width="1200" height="1125"
          alt="${escapeHtml(`${product.name} — ${colorName(CONFIG.defaultColor)}`)}"
          ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
      </li>`,
    )
    .join('');

  // Design chips over the photo: the product image zoomed in on the print (see .gallery__chip in CSS).
  const galleryChips = CONFIG.products
    .map(
      (product, i) => `
      <button class="gallery__chip${i === 0 ? ' is-active' : ''}" type="button" data-product="${product.id}"${product.chipZoom ? ` style="--chip-zoom:${product.chipZoom}"` : ''}
        aria-pressed="${i === 0}" aria-label="${escapeHtml(product.name)}" title="${escapeHtml(product.name)}">
        <img src="${base}${productImage(product.id, CONFIG.defaultColor)}" width="1200" height="1125" alt="" decoding="async">
      </button>`,
    )
    .join('');

  const colorOptions = CONFIG.colors
    .map(
      (color) => `
      <label class="swatch" title="${escapeHtml(colorName(color.id))}"${CONFIG.fits[0].colors.includes(color.id) ? '' : ' hidden'}>
        <input class="sr-only" type="radio" name="color" value="${color.id}"${color.id === CONFIG.defaultColor ? ' checked' : ''}>
        <span class="swatch__dot" style="--swatch:${color.swatch}"></span>
        <span class="sr-only">${escapeHtml(colorName(color.id))}</span>
      </label>`,
    )
    .join('');

  // "Adults | Kids" switch (first fit checked by default).
  const fitOptions = CONFIG.fits
    .map(
      (fit, i) => `
      <label class="fit__option">
        <input class="sr-only" type="radio" name="fit" value="${fit.id}"${i === 0 ? ' checked' : ''}>
        <span>${escapeHtml(t[`fit_${fit.id}`])}</span>
      </label>`,
    )
    .join('');

  // One size grid per fit; app.js shows the one for the selected fit. All share name="size".
  const sizeOptions = CONFIG.fits
    .map(
      (fit, i) => `
      <div class="sizes" data-fit="${fit.id}" style="--count:${fit.sizes.length}"${i === 0 ? '' : ' hidden'}>${fit.sizes
        .map(
          (size) => `
        <label class="chip">
          <input class="sr-only" type="radio" name="size" value="${size}">
          <span>${size}</span>
        </label>`,
        )
        .join('')}
      </div>`,
    )
    .join('');

  const languageLinks = CONFIG.languages
    .map((lang) => {
      const href = base + (lang.code === CONFIG.languages[0].code ? '' : `${lang.code}/`) || './';
      const current = lang.code === language.code ? ' aria-current="page"' : '';
      return `<a class="lang__link" href="${href}" hreflang="${lang.code}" lang="${lang.code}" data-lang="${lang.code}"${current}>${lang.label}</a>`;
    })
    .join('');

  const hreflangLinks = [
    ...CONFIG.languages.map((lang) => `<link rel="alternate" hreflang="${lang.code}" href="${pageUrl(lang.code)}">`),
    `<link rel="alternate" hreflang="x-default" href="${pageUrl(CONFIG.languages[0].code)}">`,
  ].join('');

  // Visitors who picked another language before are sent back to it when they land on the default page.
  const otherCodes = CONFIG.languages.slice(1).map((lang) => lang.code);
  const languageRedirect = isDefault
    ? `<script>try{var l=localStorage.getItem('alfaro.lang');if(${JSON.stringify(otherCodes)}.indexOf(l)>-1)location.replace(l+'/'+location.search+location.hash)}catch(e){}</script>`
    : '';

  // GoatCounter (cookie-free analytics): counts page views; app.js sends events via track().
  // Only in production builds, so local testing doesn't pollute the stats.
  const analytics =
    CONFIG.goatcounterCode && !DEV
      ? `<script data-goatcounter="https://${escapeHtml(CONFIG.goatcounterCode)}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`
      : '';

  // Donations: payment-link buttons (Revolut, PayPal) and copyable fields (Satispay, IBAN).
  // Empty config fields hide that option.
  const { revolutUrl, paypalUrl, satispay, iban, holder } = CONFIG.donation;
  const linkButton = (url, label, variant) =>
    url
      ? `<a class="btn ${variant}" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(label)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>`
      : '';
  const copyField = (label, shown, copied) =>
    `<div class="donate__field">
        <span class="donate__label">${escapeHtml(label)}</span>
        <code>${escapeHtml(shown)}</code>
        <button class="donate__copy" type="button" data-copy="${escapeHtml(copied)}" data-done="${escapeHtml(t.copied)}" aria-label="${escapeHtml(`${t.copy} ${label}`)}">${escapeHtml(t.copy)}</button>
      </div>`;
  const donateButtons = linkButton(revolutUrl, t.donateRevolut, 'btn--primary') + linkButton(paypalUrl, t.donatePaypal, 'btn--ghost');
  const donateFields =
    (satispay ? copyField('Satispay', satispay, satispay.replace(/^@/, '')) : '') +
    (iban ? copyField(t.donateBank, iban, iban.replace(/\s/g, '')) : '');
  const donateBlock =
    donateButtons || donateFields
      ? `<details class="dialog__donate">
        <summary>${escapeHtml(t.donatePrompt)}</summary>
        <div class="donate__body">
          ${donateButtons ? `<div class="donate__buttons">${donateButtons}</div>` : ''}
          <div class="donate__fields">
            ${donateFields}
            ${iban ? `<p class="donate__meta">${escapeHtml(format(t.donateHolder, { name: holder }))} · ${escapeHtml(t.donateReference)}</p>` : ''}
          </div>
        </div>
      </details>`
      : '';

  // Christmas alert: rendered while CONFIG.christmasDeadline hasn't passed; app.js removes it
  // in the browser once the day is over (the site is static, so the build date alone isn't enough).
  const deadline = CONFIG.christmasDeadline;
  const showChristmas = Boolean(deadline) && new Date().toISOString().slice(0, 10) <= deadline;
  const christmasText = (key) => {
    const date = new Intl.DateTimeFormat(language.locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
      .format(new Date(`${deadline}T00:00:00Z`));
    return format(escapeHtml(t[key]), { date: `<strong>${escapeHtml(date)}</strong>` });
  };
  const giftIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5"/></svg>';
  const christmasSpec = showChristmas
    ? `<li class="spec spec--xmas" data-until="${deadline}">${giftIcon}<span>${christmasText('xmasSpec')}</span></li>`
    : '';
  const christmasOrder = showChristmas
    ? `<p class="order__xmas" data-until="${deadline}">${giftIcon}<span>${christmasText('xmasOrder')}</span></p>`
    : '';

  // "Where does your money go?" text: a blank line (\n\n) in the translation starts a new paragraph.
  const impactParagraphs = t.impactBody
    .split(/\n\s*\n/)
    .map((paragraph) => `<p>${escapeHtml(paragraph.trim())}</p>`)
    .join('');

  // "Legal & privacy" popup: three sections. In the texts a blank line starts a paragraph and
  // **…** marks a bold lead-in; {placeholders} come from CONFIG so prices and contacts stay in sync.
  const legalVars = {
    ...CONFIG.legal,
    price: money(CONFIG.price),
    bundlePrice: money(CONFIG.bundlePrice),
    min: CONFIG.bundleMinQty,
  };
  const legalHtml = (text) =>
    format(text, legalVars)
      .split(/\n\s*\n/)
      .map((p) => `<p>${escapeHtml(p.trim()).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`)
      .join('');
  const legalSections = [
    [t.legalNoticeTitle, t.legalNotice],
    [t.termsTitle, t.terms + (CONFIG.legal.manufacturer ? `\n\n${t.legalManufacturer}` : '')],
    [t.privacyTitle, t.privacy],
  ]
    .map(([title, body]) => `<section class="legal__section"><h3>${escapeHtml(title)}</h3>${legalHtml(body)}</section>`)
    .join('');

  // Illustrator credit on the story illustration: a link when CONFIG.illustrator.url is set.
  const { name: illustratorName, url: illustratorUrl } = CONFIG.illustrator;
  const creditText = escapeHtml(format(t.illustrationBy, { name: illustratorName }));
  const illustrationCredit = illustratorUrl
    ? `<a class="dialog__credit" href="${escapeHtml(illustratorUrl)}" target="_blank" rel="noopener">${creditText}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>`
    : `<p class="dialog__credit">${creditText}</p>`;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t.heading,
    itemListElement: CONFIG.products.map((product, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: `${product.name} — ${t.heading}`,
        brand: { '@type': 'Brand', name: 'Alfaro' },
        image: CONFIG.colors.map((color) => CONFIG.siteUrl + productImage(product.id, color.id)),
        size: CONFIG.fits.flatMap((fit) => fit.sizes), // adult sizes + kids sizes (ages)
        offers: {
          '@type': 'Offer',
          price: CONFIG.price,
          priceCurrency: CONFIG.currency,
          availability: 'https://schema.org/PreOrder',
          url: pageUrl(language.code),
        },
      },
    })),
  }).replace(/</g, '\\u003c');

  const text = {
    ...t,
    lang: language.code,
    ogLocale: language.ogLocale,
    base,
    version,
    canonicalUrl: pageUrl(language.code),
    ogImageUrl: CONFIG.siteUrl + CONFIG.ogImage,
    firstProductName: firstProduct.name,
    defaultColorName: colorName(CONFIG.defaultColor),
    formattedPrice: money(CONFIG.price),
    bundleHint: format(t.bundleHint, { unit: money(CONFIG.bundlePrice), min: CONFIG.bundleMinQty }),
    maxQuantity: CONFIG.maxQuantity,
    goal: CONFIG.goal,
    raised: CONFIG.raised,
    progressText,
    // Progress card: "100 € de 1500 €" + deadline, or at 0 €: "1500 € para diciembre de 2027" + invitation.
    impactLabel: firstSupporters ? t.goalLabel : t.raisedLabel, // small label before the big amount
    impactRaised: money(firstSupporters ? CONFIG.goal : CONFIG.raised),
    impactOf: firstSupporters
      ? format(t.impactBy, { date: goalDate })
      : format(t.impactOf, { goal: money(CONFIG.goal) }),
    impactGoal: firstSupporters ? t.progressFirst : format(t.impactGoal, { date: goalDate }),
    progressPercent: progressPercent.toFixed(2),
    spotifyEmbedUrl: CONFIG.spotifyEmbedUrl,
    spotifyAlbumUrl: CONFIG.spotifyAlbumUrl,
    youtubeUrl: CONFIG.youtubeUrl,
  };
  // Spotify icon (Spotify's logo, filled) shown next to both "Legal & privacy" links.
  const spotifyLink = CONFIG.spotifyArtistUrl
    ? `<a class="spotify-link" href="${escapeHtml(CONFIG.spotifyArtistUrl)}" target="_blank" rel="noopener" aria-label="${escapeHtml(t.spotifyArtist)}" title="${escapeHtml(t.spotifyArtist)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg></a>`
    : '';
  const raw = {
    spotifyLink,
    gallerySlides,
    galleryChips,
    colorOptions,
    sizeOptions,
    fitOptions,
    languageLinks,
    hreflangLinks,
    languageRedirect,
    analytics,
    donateBlock,
    christmasSpec,
    christmasOrder,
    illustrationCredit,
    impactParagraphs,
    legalSections,
    jsonLd,
  };
  return renderTemplate(template, text, raw);
}

async function build() {
  const started = Date.now();
  const [{ CONFIG, productImage }, { I18N, format }] = await Promise.all([
    loadModule('config.js'),
    loadModule('i18n.js'),
  ]);
  const version = started.toString(36);

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  cpSync(join(ROOT, 'assets'), join(DIST, 'assets'), { recursive: true });

  await esbuild.build({
    entryPoints: [join(SRC, 'app.js'), join(SRC, 'styles.css')],
    outdir: DIST,
    bundle: true,
    minify: !DEV,
    sourcemap: DEV,
    target: BROWSER_TARGETS,
    format: 'iife',
    legalComments: 'none',
    // assets/ is copied to dist/ as-is; keep url('assets/…') in CSS as plain paths.
    external: ['assets/*'],
    logLevel: 'warning',
  });

  const template = readFileSync(join(SRC, 'index.html'), 'utf8');
  for (const language of CONFIG.languages) {
    const html = renderPage({ CONFIG, productImage, I18N, format }, template, language, version);
    const output = DEV
      ? html
      : await minify(html, {
          collapseWhitespace: true,
          conservativeCollapse: false,
          removeComments: true,
          removeRedundantAttributes: true,
          removeScriptTypeAttributes: true,
          minifyJS: true,
          minifyCSS: true,
          sortAttributes: true,
          sortClassName: true,
        });
    const dir = language.code === CONFIG.languages[0].code ? DIST : join(DIST, language.code);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), output);
  }

  const today = new Date().toISOString().slice(0, 10);
  const urls = CONFIG.languages.map((lang, i) => CONFIG.siteUrl + (i === 0 ? '' : `${lang.code}/`));
  const alternates = CONFIG.languages
    .map((lang, i) => `<xhtml:link rel="alternate" hreflang="${lang.code}" href="${urls[i]}"/>`)
    .join('');
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">` +
      urls.map((url) => `<url><loc>${url}</loc><lastmod>${today}</lastmod>${alternates}</url>`).join('') +
      `</urlset>\n`,
  );
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${CONFIG.siteUrl}sitemap.xml\n`);
  writeFileSync(join(DIST, '.nojekyll'), '');

  // Photos for the other fits (kids): list the missing ones. The site still works (adult photo shown instead).
  const missing = CONFIG.fits
    .slice(1)
    .flatMap((fit) => fit.colors.flatMap((color) => CONFIG.products.map((p) => productImage(p.id, color, fit.id))))
    .filter((path) => !existsSync(join(ROOT, path)));
  if (missing.length) {
    console.warn(`⚠ ${missing.length} kids photos missing (the adult photo is shown instead):\n  ${missing.join('\n  ')}`);
  }

  console.log(`✔ Built dist/ (${CONFIG.languages.map((l) => l.code).join(', ')}) in ${Date.now() - started} ms`);
}

await build();

if (DEV) {
  const ctx = await esbuild.context({});
  const { port } = await ctx.serve({ servedir: DIST, port: 8000 });
  console.log(`▶ Serving http://localhost:${port}  (watching src/ and assets/)`);
  let timer;
  const rebuild = () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch((error) => console.error(error.message)), 100);
  };
  watch(SRC, { recursive: true }, rebuild);
  watch(join(ROOT, 'assets'), { recursive: true }, rebuild);
}
