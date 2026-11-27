# Alfaro — Entrenando Paz t-shirts

One-screen page where visitors pick t-shirts, build an order and send it as a plain-text WhatsApp message.
Spanish by default (`/`), Italian (`/it/`) and English (`/en/`).

## Commands

```bash
npm install      # once
npm run dev      # build + local server on http://localhost:8000, rebuilds on save
npm run build    # minified production build in dist/
```

## Structure

```
src/index.html   page template (rendered once per language)
src/styles.css   all styles (desktop ≥ 900px = 3 columns, below = mobile layout)
src/app.js       picker, order, WhatsApp message, mobile sheet, dialogs
src/config.js    settings (shared by build and browser)
src/i18n.js      translations
build.mjs        build script (esbuild + html-minifier-terser)
assets/          images
```

## Deploy (GitHub Pages)

1. Create the `alfaro` repo and push this folder to `main`.
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` builds and publishes via `.github/workflows/deploy.yml`.
4. Set `siteUrl` in `src/config.js` to `https://<user>.github.io/alfaro/`.
