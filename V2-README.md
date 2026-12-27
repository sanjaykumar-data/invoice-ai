# Invoice AI v2
The original FastAPI, Flutter and web source is preserved; the Vercel version is in `web-v2/`. Run `python -m http.server 8765 --directory web-v2` and open localhost:8765. The browser uses a local AES-GCM encrypted vault (PBKDF2-SHA256, 600,000 iterations). It is not a cloud account; data is device/browser/origin-specific. Use encrypted backups; losing the passphrase means losing access. No provider keys, invoices or credentials are committed. OCR/PDF processing uses pinned CDN libraries; only enter sensitive production data after reviewing those dependencies and the application security. No automatic supplier notifications, mock data or remote LLM calls. The assistant is deterministic, not generative. GST inputs are user-selected arithmetic, not tax advice.
## Testing
- `node tests-v2/train.mjs` trains the Naive Bayes label classifier and runs the synthetic development benchmark (label variants repeated, not independent real data).
- `node tests-v2/test.mjs` runs engine assertions.
- `node tests-v2/evaluate-ocr.mjs` requires Python Pillow, DejaVu fonts and Tesseract; evaluates synthetic image recognition with desktop Tesseract.
- `node tests-v2/browser.cjs` requires Playwright, a working Chromium binary and a local server on port 8765.
## Limitations
English OCR only; complex layouts, handwritten invoices, and real-world evaluation remain unverified. The parser recognizes labeled invoice fields and pipe-delimited item rows; review all fields. No cloud sync, server login, automated emails, native mobile updates, or independent security audit. CSV and browser print are available. Static deployment deliberately uses no paid AI or database services.
