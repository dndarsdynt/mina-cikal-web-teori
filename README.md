# Mina Cikal Storefront Prototype (HTML, CSS, Vanilla JS)

Modular multi-page front-end prototype for the Mina Cikal catfish seed ordering and distribution platform (UI copy in Indonesian). Built without a front-end framework using plain HTML5, CSS3, and organized JavaScript modules.

This repository is the static front-end companion to the full-stack Laravel version at [mina-cikal-web-praktikum](https://github.com/dndarsdynt/mina-cikal-web-praktikum).

## Pages

- `index.html` storefront landing page
- `pages/katalog.html` and `pages/detail-produk.html` catalog and product details
- `pages/keranjang.html`, `pages/checkout.html`, and `pages/pembayaran.html` cart, checkout, and payment pages
- `pages/masuk.html`, `pages/daftar.html`, `pages/akun.html`, and `pages/pesanan.html` customer auth, profile, and order tracking
- `pages/admin/` admin management views

## Project Structure

- `assets/` images and static media
- `css/` page and component stylesheets
- `js/components/` reusable UI rendering helpers
- `js/data/` seed/mock data definitions
- `js/domain/` domain rules and calculations
- `js/pages/` page-level initialization scripts
- `js/services/geocoding.js` rate-limited OpenStreetMap Nominatim geocoding helper with timeout, caching, and precision classification
- `js/utils/` shared utility functions

## Local Preview

Because the app uses relative paths and fetch calls (such as Nominatim geocoding), serve it from a local static server rather than opening HTML files directly:

```bash
npx serve .
```

Or use the VS Code Live Server extension.

## License

MIT. See [LICENSE](./LICENSE).
