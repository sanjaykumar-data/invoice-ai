import os
import shutil
import uuid
import json
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional

import sys
# Add both root and backend directory to path to handle all local imports
root_path = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
backend_path = os.path.dirname(os.path.abspath(__file__))
if root_path not in sys.path:
    sys.path.append(root_path)
if backend_path not in sys.path:
    sys.path.append(backend_path)

# Import local modules
from ocr_engine import OCREngine
from ai_processor import AIProcessor
from fraud_detector import FraudDetector
from analytics import AnalyticsEngine
from alert_system import categorize_error, autonomous_notification

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

app = FastAPI(title="AI Invoice Intelligence Platform")

# Serve Frontend
# Static files will be mounted at the end to avoid shadowing API routes.

# Enable CORS for Flutter/Frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Constants
UPLOAD_DIR = "uploads"
if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

# Initialize engines
ocr_engine = OCREngine()
ai_processor = AIProcessor()
fraud_detector = FraudDetector()
analytics = AnalyticsEngine()

# In-memory storage for demo
processed_invoices = []

# API Routes below --

@app.post("/upload-invoice")
async def upload_invoice(file: UploadFile = File(...)):
    """
    1. Save file
    2. Extract text (OCR)
    3. Process AI (JSON)
    4. Detect Fraud
    5. Update Analytics
    """
    file_id = str(uuid.uuid4())
    file_ext = os.path.splitext(file.filename)[1]
    file_path = os.path.join(UPLOAD_DIR, f"{file_id}{file_ext}")

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        # 2. Extract Data
        # We now use the Llama 3 Vision Model directly if it's an image capable format for better handwritten accuracy
        import base64
        
        if file_ext.lower() in [".jpg", ".jpeg", ".png"]:
            with open(file_path, "rb") as image_file:
                base64_image = base64.b64encode(image_file.read()).decode('utf-8')
            
            # Step A: Get Structured JSON via Vision
            structured_json = ai_processor.extract_json_from_image(base64_image)
            
            if "error" in structured_json:
                raise HTTPException(status_code=500, detail=structured_json["error"])
            
            # Step B: Also get raw OCR text via Tesseract for the UI 'OCR' field
            try:
                ocr_text = ocr_engine.process_file(file_path, UPLOAD_DIR)
            except Exception as e:
                ocr_text = f"Tesseract OCR failed: {str(e)}. Using AI extraction results instead."
        else:
            # Fallback for PDFs
            ocr_text = ocr_engine.process_file(file_path, UPLOAD_DIR)
            structured_json = ai_processor.extract_json(ocr_text)

        # 4. Fraud Detection
        fraud_results = fraud_detector.calculate_fraud_score(structured_json)
        
        # 4b. NEW: Autonomous Audit & Alert System
        notification_log = None
        error_info = categorize_error(structured_json)
        
        if error_info and error_info.get("bucket"):
            # We explicitly define the notification details to send back to UI
            supplier_name = structured_json.get("supplier", {}).get("name", "Vendor")
            email_address = structured_json.get("supplier", {}).get("supplier_email", "")
            if not email_address or email_address == "Not Available":
                email_address = "alerts@invoiceai.test"
            
            # Make sure this updated email is saved back to JSON for the Frontend UI!
            if "supplier" not in structured_json:
                structured_json["supplier"] = {}
            structured_json["supplier"]["supplier_email"] = email_address
            
            if error_info.get("bucket") == "[CALCULATION_MISTAKE]":
                msg = f"Hello {supplier_name}, math error detected (Calculated {error_info['calc']}). please fix."
            else:
                msg = f"Hello {supplier_name}, compliance error: {error_info.get('field', 'Missing Fields')} is missing."
                
            # Send alert logic
            autonomous_notification(structured_json, None)
            
            analytics.increment_alerts({
                "vendor": supplier_name,
                "type": error_info["bucket"],
                "details": msg
            }) # Track alerts for dashboard
            
            notification_log = {
                "to": email_address,
                "message": msg,
                "status": "EMAIL SENT"
            }

            # Add to alerts list for frontend display with premium branding
            fraud_results["alerts"].append(f"ALERT {error_info['bucket']}: Email Alert sent to {email_address}")
        
        alerts = fraud_detector.generate_messages(fraud_results, structured_json)
        
        full_report = {
            "id": file_id,
            "filename": file.filename,
            "ocr_text": ocr_text,
            "structured_data": structured_json,
            "fraud_report": fraud_results,
            "alerts": alerts,
            "notification": notification_log
        }
        
        # 5. Update Analytics
        analytics.add_invoice(structured_json)
        processed_invoices.append(full_report)
        
        return full_report
    
    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        print(f"CRITICAL ERROR Processing Invoice:\n{error_msg}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/dashboard")
async def get_dashboard():
    stats = analytics.get_dashboard_stats()
    return stats

@app.get("/compare-suppliers")
async def compare_suppliers(product: str):
    return analytics.get_supplier_comparison(product)

@app.post("/chat")
async def chat_assistant(question: str = Form(...), invoice_id: Optional[str] = Form(None)):
    """Ask AI questions about invoice data."""
    context = processed_invoices
    if invoice_id:
        context = [inv for inv in processed_invoices if inv["id"] == invoice_id]
        
    answer = ai_processor.answer_question(question, context)
    return {"answer": answer}

@app.get("/export/csv")
async def export_csv():
    # Simple logic to convert processed_invoices to CSV
    # In a real app, use streaming response
    return {"message": "Export feature triggered"}
# Serve Frontend (Catch-all)
app.mount("/", StaticFiles(directory="frontend", html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
