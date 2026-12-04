/**
 * Site configuration — the only file you need to edit day to day.
 * Used both by the build (build.mjs) and by the browser (app.js).
 */
export const CONFIG = {
  // WhatsApp number that receives the orders: country code + number, digits only.
  // Example for Italy: "393331234567". Leave empty to let the visitor pick a contact.
  whatsappNumber: '393755717737',

  // Public URL of the site, with a trailing slash. Used for canonical links, sitemap and link previews.
  siteUrl: 'https://joseda7.github.io/alfaro/',

  // Seller details for the "Legal & privacy" popup (legal notice, terms of sale, privacy policy).
  // address: shown as is; a full postal address (or a domiciliation address) is safer than just the city.
  // manufacturer: name + address of the t-shirt maker/supplier (EU product-safety rules); hidden while empty.
  legal: {
    name: 'Alejandro Alcaraz',
    email: 'alfaro.somos@gmail.com',
    phone: '+39 375 571 7737', // the WhatsApp number above, formatted for reading
    address: 'Milano (MI), Italia',
    manufacturer: '', // TODO: supplier/manufacturer name and address
  },

  // GoatCounter analytics (cookie-free): your site code, e.g. 'alfaro' for alfaro.goatcounter.com.
  // Empty = no analytics script is added.
  goatcounterCode: 'alfaro',

  // Link-preview image (WhatsApp, social media): a 1200x630 JPG, which every app displays reliably.
  ogImage: 'assets/images/ocelote_black_og_1200x630.jpg',

  // Price per t-shirt, in euros.
  price: 25,
  currency: 'EUR',

  // Bundle price: from bundleMinQty t-shirts in total (any mix), each one costs bundlePrice.
  // The discount is shown only on the order total and in the WhatsApp message.
  bundlePrice: 22,
  bundleMinQty: 3,

  // Colfuturo repayment progress, in euros. Update "raised" by hand.
  // goalBy (YYYY-MM): the deadline shown in the goal line, e.g. "para diciembre de 2027".
  // While raised is 0 the bar shows a "be one of the first" message instead of "0 € of …".
  goal: 1500,
  raised: 0,
  goalBy: '2027-12',

  // Donations (in the "Where does your money go?" dialog). Leave any field empty to hide that option.
  // revolutUrl / paypalUrl: payment links shown as buttons (they work on phones too).
  // satispay / iban: shown with a "Copy" button; holder is the bank account name (EU banks check it).
  donation: {
    revolutUrl: 'https://revolut.me/alejanq1nu',
    paypalUrl: 'https://www.paypal.me/AlejandroAlcaraz294',
    satispay: '@aalcarazzapat94',
    iban: 'LT18 3250 0255 8064 1186',
    holder: 'Alejandro Alcaraz',
  },

  // Christmas alert (picker + order panel): shown until the end of this day (YYYY-MM-DD), then hidden
  // automatically. Set to '' to turn it off; change the date for next season.
  christmasDeadline: '2026-12-06',

  // Album link under the story text (the ?si= share-tracking code isn't needed).
  // Credit shown on the MONTAÑA illustration in the story dialog (plain text if url is empty).
  illustrator: { name: 'Juan Martínez Tirado', url: 'https://www.juanmartineztirado.com/' },

  spotifyAlbumUrl: 'https://open.spotify.com/album/1FMl3EYA8CdnGkScC1t0BD',
  // Spotify icon next to the "Legal & privacy" link. Empty = no icon.
  spotifyArtistUrl: 'https://open.spotify.com/artist/0nkrxajl6AFLsSWOAxo6Ye',
  // Player in the story dialog: the single track «MONTAÑA» (fits Spotify's slim 80px player cleanly).
  // theme=0 = Spotify's dark player, which stands out on the sky-blue dialog (the default takes the album's blue).
  spotifyEmbedUrl: 'https://open.spotify.com/embed/track/2pE7Z4ip9obeA3posc1Guk?utm_source=generator&theme=0',
  youtubeUrl: 'https://youtu.be/WgEdYFSknPs',

  maxQuantity: 20,

  // Design ids must match the image file names: assets/images/products/<color>_mockup_<id>.webp
  // (kids: assets/images/products/kids/<color>_mockup_<id>_kids.webp)
  // The first one is shown by default.
  products: [
    { id: 'ocelote', name: 'Ocelote' },
    { id: 'halcon', name: 'Halcón' },
    { id: 'lobo', name: 'Lobo' },
    { id: 'mariposa', name: 'Mariposa' },
    // chipZoom: how much the design thumbnail over the photo zooms into the print (default 3).
    // This print is a thin column of text, so it's zoomed out to show all of it.
    { id: 'entrenando_paz', name: 'Entrenando Paz', chipZoom: 2.4 },
  ],

  // Color ids must match the image file names. "swatch" is the dot shown in the picker.
  colors: [
    { id: 'white', swatch: '#f3f2ee' },
    { id: 'darkheatherblue', swatch: '#5a6370' }, // measured from the fabric in the product photos
    { id: 'black', swatch: '#161616' },
  ],
  defaultColor: 'black',

  // Fits: the "Adults | Kids" switch in the picker. The first one is the default.
  // sizes: shown in the picker (kids sizes are ages); colors: the color ids this fit comes in.
  // Same price and bundle deal for both; adults and kids count together towards the bundle.
  fits: [
    { id: 'adult', sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL'], colors: ['white', 'darkheatherblue', 'black'] },
    { id: 'kids', sizes: ['3-4', '5-6', '7-8', '9-11', '12-13'], colors: ['white', 'black'] },
  ],

  // Languages: the first one is the default and is served at the site root; the others at /<code>/.
  languages: [
    { code: 'es', label: 'ES', locale: 'es-ES', ogLocale: 'es_ES' },
    { code: 'it', label: 'IT', locale: 'it-IT', ogLocale: 'it_IT' },
    { code: 'en', label: 'EN', locale: 'en-GB', ogLocale: 'en_GB' },
  ],
};

// Kids photos: assets/images/products/kids/<color>_mockup_<design>_kids.webp. While one is missing,
// the browser falls back to the adult photo (data-fallback, see app.js) and the build prints a warning.
export const productImage = (productId, colorId, fitId = 'adult') =>
  fitId === 'adult'
    ? `assets/images/products/${colorId}_mockup_${productId}.webp`
    : `assets/images/products/${fitId}/${colorId}_mockup_${productId}_${fitId}.webp`;

export const fitById = (id) => CONFIG.fits.find((fit) => fit.id === id);
