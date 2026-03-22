import os
import sys
import json
import base64
from dotenv import load_dotenv

# Path fixing for local imports
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "backend")))
from ai_processor import AIProcessor

load_dotenv()

try:
    from trycourier import Courier
except ImportError:
    class Courier:
        def __init__(self, authorization_token=None): pass
        def send(self, message=None): return {"requestId": "mock-req-id"}

def perform_extraction(image_path):
    """
    Step 1: EXTRACTION & AUDIT using AI Vision.
    Simulating Gemini 3 extraction logic.
    """
    print(f"[*] Starting AI Extraction for: {image_path}")
    
    with open(image_path, "rb") as image_file:
        base64_image = base64.b64encode(image_file.read()).decode('utf-8')
    
    processor = AIProcessor()
    # We use the vision-capable model to simulate 'Gemini 3' as requested
    extraction = processor.extract_json_from_image(base64_image)
    
    if "error" in extraction:
        print(f"[!] Extraction failed: {extraction['error']}")
        return None

    # Adding mock confidence scores for demonstration (Step 1 requirement)
    # In a real Gemini 3 implementation, these would come from the model metadata
    extraction["_metadata"] = {
        "confidence_scores": {
            "supplier_name": 0.98,
            "gstin": 0.95,
            "phone": 0.92,
            "invoice_date": 0.99,
            "items": 0.88, # Some handwriting might be fuzzy
            "totals": 0.96
        }
    }
    
    return extraction

def run_audit(data):
    """
    Step 1 & 2: PERFORM INTERNAL MATH CHECK + ERROR CLASSIFICATION
    """
    print("[*] Running Autonomous Audit...")
    
    def to_float(val):
        try:
            return float(str(val).replace(",", "").replace("Rs.", "").strip())
        except:
            return 0.0

    # Structured Output Initialization
    output_schema = {
        "invoice_data": {
            "supplier": data.get("supplier", {}).get("name", ""),
            "email": data.get("supplier", {}).get("supplier_email", ""),
            "number": data.get("invoice", {}).get("invoice_number", ""),
            "date": data.get("invoice", {}).get("invoice_date", ""),
            "amounts": {
                "sub_total": to_float(data.get("totals", {}).get("sub_total", 0)),
                "tax_total": to_float(data.get("totals", {}).get("tax_total", 0)),
                "grand_total": to_float(data.get("totals", {}).get("grand_total", 0))
            }
        },
        "error_handling": {
            "has_error": False,
            "error_type": "NONE",
            "recipient_email": "Not Available",
            "user_friendly_message": "",
            "owner_alert_message": ""
        }
    }

    if output_schema["invoice_data"]["email"]:
         output_schema["error_handling"]["recipient_email"] = output_schema["invoice_data"]["email"]

    # 1. Math Check
    sub_total = output_schema["invoice_data"]["amounts"]["sub_total"]
    tax_total = output_schema["invoice_data"]["amounts"]["tax_total"]
    grand_total = output_schema["invoice_data"]["amounts"]["grand_total"]
    
    calculated_total = sub_total + tax_total
    
    inv_num = output_schema["invoice_data"]["number"]

    # Helper for building the strict SMS message
    supplier_name = output_schema["invoice_data"]["supplier"] or "Valued Supplier"
    
    def build_sms(error_description):
        return (f"Dear {supplier_name},\n"
                f"Issue detected in Invoice {inv_num}: {error_description}.\n"
                f"Please verify and resend the corrected invoice.\n"
                f"– Invoice Validation System")

    # 1. Math Check (Calculation Mismatch)
    if abs(calculated_total - grand_total) > 0.05:
        output_schema["error_handling"]["has_error"] = True
        output_schema["error_handling"]["error_type"] = "MATH_ERROR"
        output_schema["error_handling"]["user_friendly_message"] = build_sms("Calculation mismatch in total amount")
        output_schema["error_handling"]["owner_alert_message"] = f"Error in invoice [{inv_num}]: Math Error. Calculated total {calculated_total} does not match Grand Total {grand_total}."
        return [output_schema]
        
    # 2. Compliance Check
    missing = []
    supplier = data.get("supplier", {})
    if not supplier.get("gstin"):
        missing.append("Missing GSTIN")
        
    if not inv_num or inv_num == "Unknown":
        missing.append("Missing Invoice Number")
        
    items = data.get("items", [])
    if any(not item.get("hsn") for item in items):
        missing.append("Missing HSN code")

    if missing:
        output_schema["error_handling"]["has_error"] = True
        output_schema["error_handling"]["error_type"] = "MISSING_MANDATORY"
        error_desc = " and ".join(missing)
        output_schema["error_handling"]["user_friendly_message"] = build_sms(error_desc)
        output_schema["error_handling"]["owner_alert_message"] = f"Error in invoice [{inv_num}]: Missing Mandatory Info ({error_desc})."
        return [output_schema]

    return [output_schema]

def send_alert(data, error):
    """
    Step 3: AUTONOMOUS NOTIFICATION using Email
    """
    if not error.get("error_handling", {}).get("has_error"):
        return None

    err_info = error["error_handling"]
    name = error["invoice_data"]["supplier"]
    num = error["invoice_data"]["number"]
    email = data.get("supplier", {}).get("supplier_email", "")
    if not email or email == "Not Available":
        email = "alerts@invoiceai.test" # Default mock email

    msg = err_info.get("user_friendly_message", "")
    error_type = err_info.get("error_type", "UNKNOWN")

    print(f"\n[!] EMAIL ALERT TRIGGERED: {error_type}")
    print(f"[*] To Email: {email}")
    print(f"[*] Content: {msg}")

    n8n_webhook = os.getenv("N8N_WEBHOOK_URL", "http://localhost:5000/webhook")

    # Try n8n Webhook (Gmail Automation)
    if n8n_webhook:
        try:
            import requests
            print("[*] Dispatching Email via n8n Webhook...")
            payload = {
                "to_email": email,
                "supplier_name": name,
                "invoice_number": num,
                "error_type": error_type,
                "message": msg
            }
            response = requests.post(n8n_webhook, json=payload)
            response.raise_for_status()
            print("[+] n8n Webhook Success!")
            return {"status": "EMAIL SENT (n8n)", "requestId": "n8n-alert"}
        except Exception as e:
            print(f"[!] n8n Webhook Failed: {str(e)}")

    print("[!] Email notification failed or unconfigured. Execution will be MOCKED.")
    return {"status": "MOCKED", "requestId": "demo-id-123"}

# --- COMPATIBILITY WRAPPERS FOR MAIN API ---
def categorize_error(invoice_data):
    """Legacy wrapper for the backend API."""
    errors = run_audit(invoice_data)
    if errors and errors[0]["error_handling"]["has_error"]:
        # Mock old format for backend compatibility without changing its code directly
        err_type = errors[0]["error_handling"]["error_type"]
        bucket = "[CALCULATION_MISTAKE]" if err_type == "MATH_ERROR" else "[MISSING_FIELD]"
        return {
            "bucket": bucket,
            "calc": errors[0]["invoice_data"]["amounts"]["sub_total"] + errors[0]["invoice_data"]["amounts"]["tax_total"],
            "field": "Mandatory Fields" if err_type == "MISSING_MANDATORY" else "Unknown"
        }
    return None

def autonomous_notification(invoice_data, error_info):
    """Legacy wrapper for the backend API."""
    return send_alert(invoice_data, run_audit(invoice_data)[0])

if __name__ == "__main__":
    invoice_path = "invoice_artifact.json"
    if not os.path.exists(invoice_path):
        print(f"[!] Error: {invoice_path} not found.")
        sys.exit(1)

    # 1. Load Pre-extracted Cache
    with open(invoice_path, "r") as f:
        artifact = json.load(f)
        
    print("\n--- FINAL JSON ARTIFACT ---")
    print(json.dumps(artifact, indent=2))
    print("---------------------------\n")

    # 2. Audit
    errors = run_audit(artifact)

    # 3. Notification
    if not errors:
        print("[+] Audit Passed: No errors detected.")
    else:
        for err in errors:
            status = send_alert(artifact, err)
            if status:
                print(f"[+] Courier Status: {status.get('status', 'SENT')} (ID: {status.get('requestId')})")
