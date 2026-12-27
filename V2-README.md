# Invoice AI cloud workspace

The upgrade branch serves web-v2, independent of the original Python and Flutter clients.
Run npm install, npm run build and python -m http.server 8765 --directory dist.
Only the allowlisted production origin should be used for live authentication.
Public Neon service URLs are bundled at build time. Never put database passwords or OAuth secrets in browser code.

## Account and storage
Email one-time codes use Neon Auth. Google Identity Services uses the public web client ID and a server-verified ID token. Configure the production origin in Google Cloud. Google sessions end at token expiration. Use the same method across devices. No automatic linking by email. Configure a restricted invoice_google login without BYPASSRLS, then apply database/002.sql and supply INVOICE_GOOGLE_DB only to the production server. Never deploy database credentials in dist/. Configure dedicated SMTP before scaling email delivery.

Apply database/001.sql only to a fresh Neon Auth + Data API database. The live project already has this schema. Each invoice has a UUID, revision, server timestamps and JSON details. Authenticated records are restricted to their owner by row-level security. Updates and deletes compare revisions. Refresh fetches other devices' changes. Clearing browser storage does not remove cloud invoices. CSV exports contain sensitive plain text. Original uploads are processed in memory, not archived. Older local vaults are still accessible locally and are never silently uploaded. No independent backup schedule or recovery guarantee is included.

## Tests
Run node tests-v2/train.mjs to regenerate the label classifier, node tests-v2/test.mjs for regression checks, node tests-v2/compare.mjs for varied separators and node tests-v2/evaluate-ocr.mjs with Python, Pillow, DejaVu fonts and desktop Tesseract. Browser checks need Playwright and a local build server.
Synthetic labels include generated variants. Development examples repeat layouts and were used to refine rules. They cannot determine real accuracy. English OCR retries lower confidence pages with increased contrast. Always check tax and total values against the original before saving.
