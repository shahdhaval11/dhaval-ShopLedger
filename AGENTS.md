# ShopLedger Repository Guide

## Project overview

ShopLedger is a Node.js/Express point-of-sale app for a small shop. It provides product and inventory management, orders, customer Khata credit and settlements, pricing/coupons, GST reporting, and printable HTML invoices. The browser UI is in `public/`; the app currently stores its data in `data/db.json` through `lib/store.js`.

## Code layout

- `server.js` creates the Express app, serves `public/`, mounts the API routers, and serves `/orders/:id/invoice`.
- `routes/` contains the products, orders, customers, and reports routers.
- `lib/` contains business logic for pricing, coupons, tax, inventory, orders, ledger, reports, dates, storage, and invoice rendering.
- `config.js` contains shop metadata, tax defaults and HSN slabs, inventory defaults, and coupon definitions.
- `public/` contains the HTML, CSS, and browser JavaScript.
- `data/db.json` is the current JSON data store. Treat its contents as application data; do not reset or replace it casually.

## Project conventions and behavior

- Preserve the existing CommonJS module style and the surrounding code's callback/Express patterns when making focused changes.
- Order checkout is handled by `routes/orders.js`; shared checkout calculations are in `lib/pricing.js`, with coupon rules in `lib/coupons.js` and GST resolution in `lib/tax.js`.
- Printable invoice calculations are in `lib/invoice.js`. They currently calculate separately from checkout, so inspect both paths when changing tax, coupon, or totals behavior.
- Storage is a synchronous JSON file read/write through `lib/store.js`; consider its persistence behavior when changing order, inventory, or ledger updates.
- Do not assume values in client requests are trusted. Validate inputs at route boundaries and preserve the existing stock and Khata checks.

## Verification

- `package.json` currently has no real test suite; its `test` script is a placeholder that exits with an error.
- For code changes, prefer targeted checks that do not require changing `data/db.json`. Do not start the server or run package commands when the user asks for read-only inspection or prohibits execution.
