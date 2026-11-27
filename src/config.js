/**
 * Site configuration — the only file you need to edit day to day.
 * Used both by the build (build.mjs) and by the browser (app.js).
 */
export const CONFIG = {
  // WhatsApp number that receives the orders: country code + number, digits only.
  // Example for Italy: "393331234567". Leave empty to let the visitor pick a contact.
  whatsappNumber: '', // TODO: add the real number (Italian prefix 39)

  // Public URL of the site, with a trailing slash. Used for canonical links, sitemap and link previews.
  siteUrl: 'https://joseda7.github.io/alfaro/',

  // Price per t-shirt, in euros.
  price: 25,
  currency: 'EUR',

  // Bundle price: from bundleMinQty t-shirts in total (any mix), each one costs bundlePrice.
  // The discount is shown only on the order total and in the WhatsApp message.
  bundlePrice: 22,
  bundleMinQty: 3,

  // Colfuturo repayment progress, in euros. Update "raised" by hand.
  goal: 2500,
  raised: 25,

  // Donations (in the "Where does your money go?" dialog).
  // url: Revolut payment link (revolut.me/…); the "Donate directly" button only appears when it's set.
  // iban + holder: shown with a "Copy" button for bank transfers (EU banks check the holder name).
  donation: {
    url: '', // TODO: add the revolut.me link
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
  // Player in the story dialog: the single track «MONTAÑA» (fits Spotify's slim 80px player cleanly).
  // theme=0 = Spotify's dark player, which stands out on the sky-blue dialog (the default takes the album's blue).
  spotifyEmbedUrl: 'https://open.spotify.com/embed/track/2pE7Z4ip9obeA3posc1Guk?utm_source=generator&theme=0',
  youtubeUrl: 'https://youtu.be/WgEdYFSknPs',

  maxQuantity: 20,

  // Design ids must match the image file names: assets/images/products/<color>_mockup_<id>.webp
  // The first one is shown by default (and used for the link-preview image).
  products: [
    { id: 'ocelote', name: 'Ocelote' },
    { id: 'halcon', name: 'Halcón' },
    { id: 'lobo', name: 'Lobo' },
    { id: 'mariposa', name: 'Mariposa' },
  ],

  // Color ids must match the image file names. "swatch" is the dot shown in the picker.
  colors: [
    { id: 'white', swatch: '#f3f2ee' },
    { id: 'darkheatherblue', swatch: '#34405a' },
    { id: 'black', swatch: '#161616' },
  ],
  defaultColor: 'black',

  sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL'],

  // Languages: the first one is the default and is served at the site root; the others at /<code>/.
  languages: [
    { code: 'es', label: 'ES', locale: 'es-ES', ogLocale: 'es_ES' },
    { code: 'it', label: 'IT', locale: 'it-IT', ogLocale: 'it_IT' },
    { code: 'en', label: 'EN', locale: 'en-GB', ogLocale: 'en_GB' },
  ],
};

export const productImage = (productId, colorId) =>
  `assets/images/products/${colorId}_mockup_${productId}.webp`;
