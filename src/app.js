import { CONFIG, fitById, productImage } from './config.js';
import { I18N, format } from './i18n.js';

/* ---------- Setup ---------- */

const lang = document.documentElement.lang;
const language = CONFIG.languages.find((l) => l.code === lang) || CONFIG.languages[0];
const strings = I18N[language.code];
const t = (key, vars) => format(strings[key] ?? key, vars);
const base = language.code === CONFIG.languages[0].code ? '' : '../';
const STORAGE_KEY = 'alfaro.order.v1';
const mobileQuery = window.matchMedia('(max-width: 899px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

// Analytics event (GoatCounter, cookie-free). No-op when GoatCounter isn't configured or is blocked.
const trackEvent = (name, detail = '') => {
  try {
    window.goatcounter?.count?.({ path: name, title: String(detail), event: true });
  } catch {
    /* analytics must never break the shop */
  }
};

const money = (amount) =>
  new Intl.NumberFormat(language.locale, {
    style: 'currency',
    currency: CONFIG.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
const plural = new Intl.PluralRules(language.locale);
const itemsLabel = (count) => t(plural.select(count) === 'one' ? 'items_one' : 'items_other', { count });
const productName = (id) => CONFIG.products.find((p) => p.id === id)?.name ?? id;
const colorName = (id) => t(`color_${id}`);

const storage = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable (private mode): the order still works for this visit */
    }
  },
};

/* ---------- State ---------- */

const ADULT = CONFIG.fits[0].id;

// A line is valid when its fit exists and offers that color and size.
const isValidLine = (line) => {
  const fit = fitById(line.fit);
  return (
    Boolean(fit) &&
    CONFIG.products.some((p) => p.id === line.product) &&
    fit.colors.includes(line.color) &&
    fit.sizes.includes(line.size) &&
    Number.isInteger(line.qty) &&
    line.qty > 0
  );
};

// Orders saved before the kids option existed have no fit: they are adult t-shirts.
const loadOrder = () =>
  (storage.get(STORAGE_KEY) || [])
    .filter((line) => line && typeof line === 'object')
    .map((line) => ({ ...line, fit: line.fit || ADULT }))
    .filter(isValidLine);

const state = {
  product: CONFIG.products[0].id,
  color: CONFIG.defaultColor,
  fit: ADULT,
  order: loadOrder(),
};

const saveOrder = () => storage.set(STORAGE_KEY, state.order);
const totalItems = () => state.order.reduce((sum, line) => sum + line.qty, 0);

// What's left to reach the bundle price, e.g. "Add 1 more and save €9".
function bundleNudge(count) {
  const missing = CONFIG.bundleMinQty - count;
  const unit = money(CONFIG.bundlePrice);
  if (count === 0) return t('bundleIntro', { min: CONFIG.bundleMinQty, unit });
  if (missing === 1) {
    const saved = money(CONFIG.bundleMinQty * (CONFIG.price - CONFIG.bundlePrice));
    return t('bundleNudgeOne', { saved });
  }
  return t('bundleNudgeMany', { count: missing, unit });
}

// Bundle price applies to the whole order once it reaches CONFIG.bundleMinQty t-shirts (any mix).
function orderTotals() {
  const count = totalItems();
  const bundle = count >= CONFIG.bundleMinQty;
  const unit = bundle ? CONFIG.bundlePrice : CONFIG.price;
  const full = count * CONFIG.price;
  const total = count * unit;
  return { count, bundle, unit, full, total, saved: full - total };
}
// "M" for adults, "Niños 5-6 años" for kids.
const sizeLabel = (line) => (line.fit === ADULT ? line.size : t('kidsSize', { size: line.size }));
const lineLabel = (line) => `${line.qty}× ${productName(line.product)} · ${colorName(line.color)} · ${sizeLabel(line)}`;

// Product photo for a fit. Kids photos fall back to the adult one while missing (error listener below).
const productSrc = (product, color, fit) => base + productImage(product, color, fit);
const fallbackSrc = (product, color, fit) => (fit === ADULT ? '' : productSrc(product, color, ADULT));
function setProductImg(img, product, color, fit = state.fit) {
  const fallback = fallbackSrc(product, color, fit);
  if (fallback) img.dataset.fallback = fallback;
  else delete img.dataset.fallback;
  img.src = productSrc(product, color, fit);
}
document.addEventListener(
  'error',
  (event) => {
    const img = event.target;
    if (img.tagName !== 'IMG' || !img.dataset.fallback) return;
    img.src = img.dataset.fallback;
    delete img.dataset.fallback;
  },
  true, // image errors don't bubble: listen in the capture phase
);

/* ---------- Elements ---------- */

const picker = $('#picker');
const track = $('#galleryTrack');
const slides = $$('.gallery__slide');
const chips = $$('.gallery__chip');
const qtyInput = $('#qty');
const addBtn = $('#addBtn');
const orderPanel = $('#order');
const orderList = $('#orderList');
const scrim = $('#scrim');
const openOrderBtn = $('#openOrder');
const toast = $('#toast');

/* ---------- Picker ---------- */

function selectProduct(id, { scroll = true } = {}) {
  state.product = id;
  const index = CONFIG.products.findIndex((p) => p.id === id);
  $('#pickerName').textContent = productName(id);
  chips.forEach((chip, i) => {
    chip.classList.toggle('is-active', i === index);
    chip.setAttribute('aria-pressed', String(i === index));
  });
  if (scroll) {
    // Ignore the scroll events this programmatic scroll produces (see the gallery scroll listener).
    scrollTarget = index;
    clearTimeout(scrollTargetTimer);
    scrollTargetTimer = setTimeout(() => (scrollTarget = null), 1000);
    track.scrollTo({ left: index * track.clientWidth, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }
}
let scrollTarget = null;
let scrollTargetTimer;

function selectColor(id) {
  state.color = id;
  $('#colorName').textContent = colorName(id);
  slides.forEach((slide) => {
    const img = $('img', slide);
    setProductImg(img, slide.dataset.product, id);
    img.alt = `${productName(slide.dataset.product)} — ${colorName(id)}`;
  });
  chips.forEach((chip) => setProductImg($('img', chip), chip.dataset.product, id));
}

// "Adults | Kids": shows that fit's sizes (the chosen size is cleared) and colors, and swaps the photos.
// A color the fit doesn't come in (dark heather blue for kids) moves to the default color.
function selectFit(id) {
  const fit = fitById(id);
  state.fit = id;
  $$('.sizes', picker).forEach((grid) => (grid.hidden = grid.dataset.fit !== id));
  $$('input[name="size"]', picker).forEach((input) => (input.checked = false));
  $('#sizeLabel').textContent = t(id === ADULT ? 'size' : 'sizeKids');
  $$('input[name="color"]', picker).forEach((input) => {
    input.closest('.swatch').hidden = !fit.colors.includes(input.value);
  });
  const color = fit.colors.includes(state.color)
    ? state.color
    : fit.colors.includes(CONFIG.defaultColor)
      ? CONFIG.defaultColor
      : fit.colors[0];
  $(`input[name="color"][value="${color}"]`, picker).checked = true;
  selectColor(color);
  syncAddBtn();
}

chips.forEach((chip) =>
  chip.addEventListener('click', () => {
    selectProduct(chip.dataset.product);
    trackEvent('design-view', chip.dataset.product);
  }),
);

function setQty(value) {
  const qty = Math.min(CONFIG.maxQuantity, Math.max(1, parseInt(value, 10) || 1));
  qtyInput.value = qty;
  return qty;
}

picker.addEventListener('change', (event) => {
  const { name, value } = event.target;
  if (name === 'color') selectColor(value);
  if (name === 'size') syncAddBtn();
  if (name === 'fit') {
    selectFit(value);
    trackEvent('fit-' + value); // fit-kids / fit-adult: how many visitors look at the kids option
  }
});

// "Add to order" stays disabled until a size is picked.
const sizeHint = addBtn.title;
function syncAddBtn() {
  const hasSize = Boolean($('input[name="size"]:checked', picker));
  addBtn.disabled = !hasSize;
  addBtn.title = hasSize ? '' : sizeHint;
}

picker.addEventListener('click', (event) => {
  const stepBtn = event.target.closest('[data-qty]');
  if (stepBtn) setQty(Number(qtyInput.value) + Number(stepBtn.dataset.qty));
});

qtyInput.addEventListener('change', () => setQty(qtyInput.value));

picker.addEventListener('submit', (event) => {
  event.preventDefault();
  const size = $('input[name="size"]:checked', picker)?.value;
  if (!size) return;
  const qty = setQty(qtyInput.value);
  const before = totalItems();
  const item = { product: state.product, color: state.color, size, qty, fit: state.fit };
  addToOrder(item);

  addBtn.textContent = t('added');
  addBtn.classList.add('is-done');
  clearTimeout(addBtn.timer);
  addBtn.timer = setTimeout(() => {
    addBtn.textContent = t('addToOrder');
    addBtn.classList.remove('is-done');
  }, 1400);
  // Second toast line: bundle nudge while below the minimum, a celebration when it's just reached.
  const { count, unit } = orderTotals();
  const note =
    count < CONFIG.bundleMinQty
      ? bundleNudge(count)
      : before < CONFIG.bundleMinQty
        ? t('bundleUnlocked', { unit: money(unit) })
        : '';
  showToast(t('addedToast', { item: lineLabel(item) }), note);
  setQty(1);
});

/* ---------- Gallery (swipe / arrows) ---------- */

$$('.gallery__nav').forEach((btn) =>
  btn.addEventListener('click', () => {
    const count = CONFIG.products.length;
    const index = CONFIG.products.findIndex((p) => p.id === state.product);
    selectProduct(CONFIG.products[(index + Number(btn.dataset.step) + count) % count].id);
  }),
);

// Keep the picker in sync when the visitor swipes the gallery.
let scrollTimer;
track.addEventListener(
  'scroll',
  () => {
    resetZoom(); // a trackpad swipe or design change cancels the hover zoom
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const index = Math.round(track.scrollLeft / track.clientWidth);
      if (scrollTarget !== null) {
        if (index === scrollTarget) scrollTarget = null;
        return;
      }
      const product = CONFIG.products[index];
      if (product && product.id !== state.product) selectProduct(product.id, { scroll: false });
    }, 80);
  },
  { passive: true },
);

/* ---------- Hover zoom (desktop) ----------
   Mouse/trackpad only: the photo scales 2x (CSS .is-zoomed) around the cursor. Leaving the photo,
   or moving onto the arrows / design chips that sit above it, ends the zoom. */

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
let zoomFrame;

function resetZoom() {
  cancelAnimationFrame(zoomFrame);
  slides.forEach((slide) => slide.classList.remove('is-zoomed'));
}

slides.forEach((slide) => {
  const img = $('img', slide);
  slide.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !finePointer.matches) return;
    cancelAnimationFrame(zoomFrame); // at most one update per frame
    zoomFrame = requestAnimationFrame(() => {
      const box = slide.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 100;
      const y = ((event.clientY - box.top) / box.height) * 100;
      img.style.transformOrigin = `${x}% ${y}%`;
      slide.classList.add('is-zoomed');
    });
  });
  slide.addEventListener('pointerleave', resetZoom);
});

/* ---------- Full-screen photo viewer (touch devices) ----------
   Opened by tapping the photo or the expand button. Tap toggles 1x / 2.5x around the tapped point,
   the zoomed photo pans with native scrolling, a horizontal swipe (when not zoomed) changes design.
   The phone's back gesture closes it (a history entry is added while it's open). */

const viewer = $('#viewer');
const viewerStage = $('#viewerStage');
const viewerImg = $('#viewerImg');
const VIEWER_ZOOM = 2.5;
let viewerIndex = 0;

function showInViewer(index) {
  const count = CONFIG.products.length;
  viewerIndex = (index + count) % count;
  const product = CONFIG.products[viewerIndex];
  viewerStage.classList.remove('is-zoomed');
  viewerImg.style.width = '';
  setProductImg(viewerImg, product.id, state.color);
  viewerImg.alt = `${product.name} — ${colorName(state.color)}`;
  $('#viewerName').textContent = product.name;
}

function openViewer() {
  showInViewer(CONFIG.products.findIndex((p) => p.id === state.product));
  viewer.showModal();
  history.pushState({ alfaroViewer: true }, '');
  trackEvent('viewer-open', state.product);
}

$('#openViewer').addEventListener('click', openViewer);
slides.forEach((slide) =>
  slide.addEventListener('click', () => {
    if (!finePointer.matches) openViewer(); // desktop keeps the hover zoom
  }),
);

$$('[data-viewer-step]').forEach((btn) =>
  btn.addEventListener('click', () => showInViewer(viewerIndex + Number(btn.dataset.viewerStep))),
);

// Tap: zoom in around the tapped point, or back out.
let swipeStart = null;
viewerStage.addEventListener('click', (event) => {
  if (swipeStart?.moved) return; // the tap ended a swipe or a pan
  if (viewerStage.classList.contains('is-zoomed')) {
    viewerStage.classList.remove('is-zoomed');
    viewerImg.style.width = '';
    return;
  }
  const box = viewerImg.getBoundingClientRect();
  const fx = (event.clientX - box.left) / box.width;
  const fy = (event.clientY - box.top) / box.height;
  viewerStage.classList.add('is-zoomed');
  viewerImg.style.width = `${box.width * VIEWER_ZOOM}px`;
  // Centre the tapped spot in the screen.
  viewerStage.scrollLeft = fx * viewerImg.offsetWidth - viewerStage.clientWidth / 2;
  viewerStage.scrollTop = fy * viewerImg.offsetHeight - viewerStage.clientHeight / 2;
});

// Swipe between designs (only when not zoomed; zoomed, dragging pans the photo).
viewerStage.addEventListener(
  'touchstart',
  (event) => {
    const touch = event.touches[0];
    swipeStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, moved: false } : null;
  },
  { passive: true },
);
viewerStage.addEventListener(
  'touchmove',
  (event) => {
    if (!swipeStart) return;
    const touch = event.touches[0];
    if (Math.abs(touch.clientX - swipeStart.x) > 10 || Math.abs(touch.clientY - swipeStart.y) > 10) swipeStart.moved = true;
  },
  { passive: true },
);
viewerStage.addEventListener('touchend', (event) => {
  if (!swipeStart || viewerStage.classList.contains('is-zoomed')) return;
  const dx = event.changedTouches[0].clientX - swipeStart.x;
  const dy = event.changedTouches[0].clientY - swipeStart.y;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showInViewer(viewerIndex + (dx < 0 ? 1 : -1));
  setTimeout(() => (swipeStart = null), 0); // let the click handler see "moved" first
});

// On close: keep the page on the design the visitor ended on, and drop our history entry.
viewer.addEventListener('close', () => {
  const product = CONFIG.products[viewerIndex];
  if (product.id !== state.product) selectProduct(product.id);
  if (history.state?.alfaroViewer) history.back();
});
window.addEventListener('popstate', () => {
  if (viewer.open) viewer.close();
});

// Keep the current slide in view when the layout changes size.
window.addEventListener('resize', () => {
  const index = CONFIG.products.findIndex((p) => p.id === state.product);
  track.scrollTo({ left: index * track.clientWidth });
});

/* ---------- Order ---------- */

function addToOrder(item) {
  const existing = state.order.find(
    (line) =>
      line.product === item.product && line.color === item.color && line.size === item.size && line.fit === item.fit,
  );
  if (existing) existing.qty = Math.min(CONFIG.maxQuantity * 5, existing.qty + item.qty);
  else state.order.push(item);
  saveOrder();
  renderOrder();
  setSent(false);
  // e.g. "1× ocelote · black · M" or "1× ocelote · black · kids 5-6"
  const size = item.fit === ADULT ? item.size : `${item.fit} ${item.size}`;
  trackEvent('add-to-order', `${item.qty}× ${item.product} · ${item.color} · ${size}`);
}

function changeLine(index, delta) {
  const line = state.order[index];
  if (!line) return;
  line.qty += delta;
  if (line.qty <= 0) state.order.splice(index, 1);
  saveOrder();
  renderOrder();
  setSent(false);
  // Keep keyboard focus inside the list after re-rendering.
  const buttons = $$('.line', orderList)[Math.min(index, state.order.length - 1)];
  const target = buttons && $(delta > 0 ? '[data-delta="1"]' : '[data-delta="-1"]', buttons);
  (target || $('#orderTitle')).focus?.();
}

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICON_MINUS = icon('M5 12h14');
const ICON_PLUS = icon('M12 5v14M5 12h14');
const ICON_TRASH = icon('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3');

function renderOrder() {
  const { count, bundle, unit, full, total, saved } = orderTotals();

  // Bundle nudge above the total until the bundle price applies (then the saving line takes over).
  const nudge = $('#orderNudge');
  nudge.hidden = bundle;
  nudge.textContent = bundle ? '' : bundleNudge(count);

  orderList.innerHTML = state.order
    .map((line, index) => {
      const name = productName(line.product);
      const meta = `${colorName(line.color)} · ${sizeLabel(line)}`;
      const fallback = fallbackSrc(line.product, line.color, line.fit);
      const removing = line.qty === 1;
      return `
      <li class="line">
        <img class="line__img" src="${productSrc(line.product, line.color, line.fit)}"${fallback ? ` data-fallback="${fallback}"` : ''} alt="" width="1200" height="1125" loading="lazy">
        <div class="line__info">
          <p class="line__name">${name}</p>
          <p class="line__meta">${meta}</p>
          <p class="line__price">${money(line.qty * CONFIG.price)}</p>
        </div>
        <div class="stepper stepper--small" role="group" aria-label="${name} · ${meta}">
          <button class="stepper__btn" type="button" data-index="${index}" data-delta="-1"
            aria-label="${removing ? t('remove') : t('decrease')}">${removing ? ICON_TRASH : ICON_MINUS}</button>
          <span class="stepper__value" aria-label="${t('quantity')}: ${line.qty}">${line.qty}</span>
          <button class="stepper__btn" type="button" data-index="${index}" data-delta="1"
            aria-label="${t('increase')}">${ICON_PLUS}</button>
        </div>
      </li>`;
    })
    .join('');

  $('#orderEmpty').hidden = count > 0;
  $('#orderTotal').textContent = count ? money(total) : '—';
  // Bundle: previous total struck through, new total in bold, saving explained below.
  const was = $('#orderWas');
  was.hidden = !bundle;
  was.innerHTML = bundle ? `<span class="sr-only">${t('totalBefore')}: </span>${money(full)}` : '';
  const saving = $('#orderSaving');
  saving.hidden = !bundle;
  saving.textContent = bundle ? t('bundleSaving', { unit: money(unit), saved: money(saved) }) : '';
  $('#orderCount').textContent = count ? itemsLabel(count) : '';
  $('#sendBtn').disabled = count === 0;
  $('#barCount').textContent = count;
  $('#barTotal').textContent = count ? money(total) : '';
  openOrderBtn.classList.toggle('has-items', count > 0);
}

// Keep the order in sync when it changes in another tab.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  state.order = loadOrder();
  renderOrder();
});

orderList.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-delta]');
  if (btn) changeLine(Number(btn.dataset.index), Number(btn.dataset.delta));
});

/* ---------- WhatsApp ---------- */

function whatsappMessage() {
  const { count, bundle, unit, total, saved } = orderTotals();
  const vars = { items: itemsLabel(count), unit: money(unit), price: money(total), saved: money(saved) };
  return [
    t('waGreeting'),
    '',
    ...state.order.map((line) => `• ${lineLabel(line)}`),
    '',
    t(bundle ? 'waTotalBundle' : 'waTotal', vars),
  ].join('\n');
}

// After sending: a thank-you note in the order panel (seen when the visitor comes back from WhatsApp),
// with the option to empty the order. Any change to the order hides it again.
const sentNote = $('#orderSent');
const SENT_NOTE_MS = 8000;
let sentTimer;
const setSent = (sent) => {
  clearTimeout(sentTimer);
  document.removeEventListener('visibilitychange', startSentTimer);
  sentNote.classList.remove('is-leaving');
  sentNote.hidden = !sent;
  orderPanel.classList.toggle('is-sent', sent);
  if (!sent) return;
  // Fade the note out a few seconds after the visitor is back on the page: while WhatsApp has the
  // screen (this tab hidden) the countdown waits, so the thank-you is still there when they return.
  if (document.hidden) document.addEventListener('visibilitychange', startSentTimer);
  else startSentTimer();
};
function startSentTimer() {
  if (document.hidden) return;
  document.removeEventListener('visibilitychange', startSentTimer);
  sentTimer = setTimeout(() => {
    sentNote.classList.add('is-leaving');
    sentTimer = setTimeout(() => setSent(false), reducedMotion.matches ? 0 : 400); // after the fade
  }, SENT_NOTE_MS);
}

$('#closeSent').addEventListener('click', () => {
  setSent(false);
  $('#orderTitle').focus?.(); // the button disappears: keep keyboard focus in the order panel
});

$('#newOrder').addEventListener('click', () => {
  state.order = [];
  saveOrder();
  renderOrder();
  setSent(false);
});

$('#sendBtn').addEventListener('click', () => {
  if (!state.order.length) return;
  // e.g. "3 camisetas" or "3 camisetas · kids 1"
  const kids = state.order.filter((line) => line.fit !== ADULT).reduce((sum, line) => sum + line.qty, 0);
  trackEvent('whatsapp-send', itemsLabel(totalItems()) + (kids ? ` · kids ${kids}` : ''));
  setSent(true);
  const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(whatsappMessage())}`;
  // Open WhatsApp in a new tab so the shop (and the order) stays open here. Not using the 'noopener'
  // feature: with it window.open() always returns null, which would look like a blocked popup.
  const opened = window.open(url, '_blank');
  if (opened) opened.opener = null; // same protection as rel="noopener"
  else window.location.href = url; // popup really blocked: open WhatsApp in this tab instead
});

/* ---------- Mobile order sheet ---------- */

function setSheet(open) {
  if (!mobileQuery.matches) open = false;
  document.body.classList.toggle('sheet-open', open);
  openOrderBtn.setAttribute('aria-expanded', String(open));
  scrim.hidden = !open;
  $('#main').inert = open;
  $('.info').inert = open;
  if (open) orderPanel.focus();
  else if (document.activeElement && orderPanel.contains(document.activeElement)) openOrderBtn.focus();
}

openOrderBtn.addEventListener('click', () => setSheet(true));
$('#closeOrder').addEventListener('click', () => setSheet(false));
scrim.addEventListener('click', () => setSheet(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.body.classList.contains('sheet-open')) setSheet(false);
});
mobileQuery.addEventListener?.('change', () => setSheet(false));

/* ---------- Dialogs ---------- */

$$('[data-dialog]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const dialog = document.getElementById(btn.dataset.dialog);
    // Load the Spotify player only when the story is opened.
    $$('iframe[data-src]', dialog).forEach((frame) => {
      frame.src = frame.dataset.src;
      frame.removeAttribute('data-src');
    });
    dialog.showModal();
    trackEvent('open-' + dialog.id); // open-impactDialog / open-storyDialog
  }),
);

$$('dialog').forEach((dialog) => {
  // ✕ and any other [data-close] button (e.g. "Choose your t-shirt", which returns to the shop)
  $$('[data-close]', dialog).forEach((btn) => btn.addEventListener('click', () => dialog.close()));
  // Close when clicking the backdrop.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
});

/* ---------- Language preference ---------- */

$$('.lang__link').forEach((link) =>
  link.addEventListener('click', () => {
    try {
      localStorage.setItem('alfaro.lang', link.dataset.lang);
    } catch {
      /* ignore */
    }
  }),
);

/* ---------- Tooltips (product features + delivery) ----------
   Shown on mouse hover or keyboard focus, toggled by tap/click; Esc, scroll or a tap elsewhere closes.
   Screen readers get the text through aria-describedby, so the visual bubble is aria-hidden. */

const tooltip = $('#tooltip');
let tipOwner = null;
let tipPinned = false;

function showTip(btn, pinned = false) {
  tipOwner = btn;
  tipPinned = pinned;
  tooltip.textContent = document.getElementById(btn.getAttribute('aria-describedby')).textContent;
  tooltip.hidden = false;

  // Fixed positioning keeps the bubble out of the picker's overflow; above the trigger when it fits.
  const gap = 8;
  const margin = 8;
  const anchor = btn.getBoundingClientRect();
  const box = tooltip.getBoundingClientRect();
  const left = Math.min(
    Math.max(margin, anchor.left + anchor.width / 2 - box.width / 2),
    window.innerWidth - box.width - margin,
  );
  const above = anchor.top - box.height - gap;
  const top = above >= margin ? above : anchor.bottom + gap;
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function hideTip() {
  if (!tipOwner) return;
  tipOwner = null;
  tipPinned = false;
  tooltip.hidden = true;
}

$$('.spec__tip').forEach((btn) => {
  btn.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && !tipPinned) showTip(btn);
  });
  btn.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && !tipPinned && tipOwner === btn) hideTip();
  });
  btn.addEventListener('focus', () => {
    if (btn.matches(':focus-visible')) showTip(btn);
  });
  btn.addEventListener('blur', () => {
    if (tipOwner === btn) hideTip();
  });
  btn.addEventListener('click', () => {
    if (tipOwner === btn && tipPinned) hideTip();
    else showTip(btn, true);
  });
});

document.addEventListener('pointerdown', (event) => {
  if (tipOwner && !tipOwner.contains(event.target)) hideTip();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideTip();
});
window.addEventListener('resize', hideTip);
document.addEventListener('scroll', hideTip, { capture: true, passive: true });

$$('.dialog__donate').forEach((details) =>
  details.addEventListener('toggle', () => details.open && trackEvent('donate-open')),
);

/* ---------- Copy IBAN ---------- */

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  // Fallback for older browsers / non-HTTPS: copy through a temporary, off-screen textarea.
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;opacity:0';
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
}

$$('.donate__copy').forEach((btn) => {
  const label = btn.textContent;
  btn.addEventListener('click', () => {
    copyText(btn.dataset.copy)
      .then(() => {
        btn.textContent = btn.dataset.done;
        clearTimeout(btn.timer);
        btn.timer = setTimeout(() => (btn.textContent = label), 1600);
      })
      .catch(() => {
        // Copy blocked: select the IBAN so the visitor can copy it by hand.
        const range = document.createRange();
        range.selectNodeContents($('code', btn.parentElement));
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      });
  });
});

/* ---------- Toast ---------- */

function showToast(message, note = '') {
  toast.textContent = message;
  toast.classList.toggle('has-note', Boolean(note));
  if (note) {
    const line = document.createElement('span');
    line.className = 'toast__note';
    line.textContent = note;
    toast.append(line);
  }
  toast.classList.add('is-visible');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

/* ---------- Time-limited alerts ---------- */

// Remove elements whose data-until day (YYYY-MM-DD, visitor's local date) is over.
{
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  $$('[data-until]').forEach((el) => {
    if (today > el.dataset.until) el.remove();
  });
}

/* ---------- Init ---------- */

renderOrder();

// On reload the browser may restore the checked color, fit and size: bring the picker in line with them.
{
  const checked = (name) => $(`input[name="${name}"]:checked`, picker)?.value;
  const size = checked('size');
  const color = checked('color');
  if (color && color !== state.color) selectColor(color);
  const fit = checked('fit');
  if (fit && fit !== state.fit) {
    selectFit(fit); // clears the size…
    const restored = $(`.sizes[data-fit="${fit}"] input[value="${size}"]`, picker);
    if (restored) restored.checked = true; // …so put it back if it belongs to this fit
  }
}
syncAddBtn();
