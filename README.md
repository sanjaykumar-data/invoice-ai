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
