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
import { cpSync, mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs';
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
  const progressText = format(t.impactProgress, { raised: money(CONFIG.raised), goal: money(CONFIG.goal) });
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
      <button class="gallery__chip${i === 0 ? ' is-active' : ''}" type="button" data-product="${product.id}"
        aria-pressed="${i === 0}" aria-label="${escapeHtml(product.name)}" title="${escapeHtml(product.name)}">
        <img src="${base}${productImage(product.id, CONFIG.defaultColor)}" width="1200" height="1125" alt="" decoding="async">
      </button>`,
    )
    .join('');

  const colorOptions = CONFIG.colors
    .map(
      (color) => `
      <label class="swatch" title="${escapeHtml(colorName(color.id))}">
        <input class="sr-only" type="radio" name="color" value="${color.id}"${color.id === CONFIG.defaultColor ? ' checked' : ''}>
        <span class="swatch__dot" style="--swatch:${color.swatch}"></span>
        <span class="sr-only">${escapeHtml(colorName(color.id))}</span>
      </label>`,
    )
    .join('');

  const sizeOptions = CONFIG.sizes
    .map(
      (size) => `
      <label class="chip">
        <input class="sr-only" type="radio" name="size" value="${size}">
        <span>${size}</span>
      </label>`,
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

  // Donations: "Donate directly" button (only with a payment link) + IBAN with a copy button.
  const { url: donateUrl, iban, holder } = CONFIG.donation;
  const donateButton = donateUrl
    ? `<a class="btn btn--primary" href="${escapeHtml(donateUrl)}" target="_blank" rel="noopener">${escapeHtml(t.donate)}</a>`
    : '';
  const bankBlock = iban
    ? `<div class="donate__bank">
        <p>${escapeHtml(donateUrl ? t.donateBankOr : t.donateBank)}</p>
        <div class="donate__iban">
          <code>${escapeHtml(iban)}</code>
          <button class="donate__copy" type="button" data-copy="${escapeHtml(iban.replace(/\s/g, ''))}" data-done="${escapeHtml(t.copied)}">${escapeHtml(t.copy)}</button>
        </div>
        <p class="donate__meta">${escapeHtml(format(t.donateHolder, { name: holder }))} · ${escapeHtml(t.donateReference)}</p>
      </div>`
    : '';
  const donateBlock =
    donateUrl || iban
      ? `<div class="dialog__donate">
        <div class="donate__row"><p>${escapeHtml(t.donatePrompt)}</p>${donateButton}</div>
        ${bankBlock}
      </div>`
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
    ogImageUrl: CONFIG.siteUrl + productImage(firstProduct.id, 'white'),
    firstProductName: firstProduct.name,
    defaultColorName: colorName(CONFIG.defaultColor),
    formattedPrice: money(CONFIG.price),
    bundleHint: format(t.bundleHint, { unit: money(CONFIG.bundlePrice), min: CONFIG.bundleMinQty }),
    maxQuantity: CONFIG.maxQuantity,
    goal: CONFIG.goal,
    raised: CONFIG.raised,
    progressText,
    impactGoal: format(t.impactGoal, { goal: money(CONFIG.goal) }),
    progressPercent: progressPercent.toFixed(2),
    spotifyEmbedUrl: CONFIG.spotifyEmbedUrl,
    spotifyAlbumUrl: CONFIG.spotifyAlbumUrl,
    youtubeUrl: CONFIG.youtubeUrl,
  };
  const raw = {
    gallerySlides,
    galleryChips,
    colorOptions,
    sizeOptions,
    languageLinks,
    hreflangLinks,
    languageRedirect,
    donateBlock,
    christmasSpec,
    christmasOrder,
    illustrationCredit,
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
