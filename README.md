# Invoice AI

[Open Invoice AI](https://invoice-ai-v2-neon.vercel.app/) · [Setup and architecture](V2-README.md) · [Browser tests](tests-v2/login.py)

Invoice AI turns scanned invoices and PDFs into editable records. It runs OCR in the browser, identifies invoice fields with a trained label classifier and parsing rules, and highlights missing information for review.

## Try the workflow

1. Sign in with Google or an email code. Use the same method each time because the two methods open separate workspaces.
2. Choose **Scan invoice** and upload a PDF or image, or paste the sample below and select **Extract fields**.
3. Check the supplier, invoice number, GST amounts and total. Save the record to see it in **Invoices** and **Analytics**.

```text
Supplier: Example Paper Works
Invoice number: SAMPLE-042
Invoice date: 2026-12-15
Subtotal: 1000
CGST: 90
SGST: 90
Total tax: 180
Grand total: 1180
```

## How it works

- **Document processing** uses PDF.js and Tesseract.js in the browser. Review extracted amounts before saving.
- **Invoice management** includes duplicate checks, GST calculations, supplier spending, CSV export and revision history.
- **Multi-user storage** uses Neon PostgreSQL with row-level access policies and revision checks to prevent stale edits. The app sends saved invoice details to the database. Original uploads stay on the device.

The [evaluation scripts](tests-v2/) use synthetic invoices. Accuracy varies with image quality and layout. The [database migrations](database/) run in numeric order on a fresh installation. Keep server credentials out of browser code and Git.

---

## Original Python and Flutter project

The instructions below describe the earlier implementation preserved on [master](https://github.com/sanjaykumar-data/invoice-ai/tree/master).

# AI Invoice Intelligence Platform

A complete AI-powered system that extracts data from invoices using OCR and Llama3, provides fraud detection, and analytics.

## 🚀 Getting Started

### 1. Backend Setup (FastAPI)
1. Navigate to the `backend/` directory.
2. Install dependencies:
   ```bash
   pip install -r ../requirements.txt
   ```
3. **Required Software**:
   - Install [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) and ensure it's in your PATH.
4. **API Keys**:
   - Create a `.env` file in the `backend/` folder.
   - Add your Groq API Key: `GROQ_API_KEY=your_key_here`
5. Run the server:
   ```bash
   python main.py
   ```
   The API will be available at `http://localhost:8000`.

### 2. Frontend Setup (Flutter)
1. Navigate to `frontend_flutter/`.
2. Install Flutter dependencies:
   ```bash
   flutter pub get
   ```
3. Update API URL:
   - If running on an Android Emulator, the default `10.0.2.2:8000` in `lib/api_service.dart` will work.
   - For physical devices, change it to your computer's local IP address (e.g., `192.168.1.5:8000`).

### 3. Generate Android APK
To build the APK for your hackathon demo:
```bash
flutter build apk --release
```
The APK will be located at:
`build/app/outputs/flutter-apk/app-release.apk`

---

## 🛠 Features
- **Smart OCR**: Uses OpenCV for noise removal and thresholding before Tesseract scanning.
- **AI Extraction**: Uses Llama3-8b via Groq API to convert raw text into a structured JSON.
- **Fraud Risk Detection**: Rules-based scoring (0-100) for high-value mismatches or missing data.
- **Spending Analytics**: Dashboard with trend visualization and supplier price comparison.
- **AI Chatbot**: Context-aware assistant to answer questions like "Who is my top supplier?".

## 📂 Project Structure
- `backend/`: FastAPI application, OCR engine, AI processor.
- `frontend_flutter/`: Flutter source code for Android/iOS/Web.
- `uploads/`: Temporary storage for processed invoices.
