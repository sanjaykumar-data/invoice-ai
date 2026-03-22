import cv2
import requests
import json

print("Starting Camera... Please wait.")
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("Error: Could not open camera. Please check if it's connected and not used by another app.")
    exit()

print("\n--- INVOICE CAMERA SCANNER ---")
print("1. Aim your invoice at the camera.")
print("2. Press 'SPACEBAR' to capture and process.")
print("3. Press 'ESC' or 'Q' to quit.\n")

while True:
    ret, frame = cap.read()
    if not ret:
        print("Failed to grab frame.")
        break
    
    cv2.imshow("Invoice Scanner - Press SPACE to capture", frame)
    
    key = cv2.waitKey(1)
    
    if key % 256 == 27 or key == ord('q'):
        # ESC or Q pressed
        print("Exiting...")
        break
    elif key % 256 == 32:
        # SPACE pressed
        print("\nSNAPPED! Sending to AI Processor...")
        cv2.imwrite("scanned_invoice.jpg", frame)
        
        # Test API
        url = "http://localhost:8000/upload-invoice"
        try:
            with open("scanned_invoice.jpg", "rb") as f:
                response = requests.post(url, files={"file": f})
            
            if response.status_code == 200:
                data = response.json()
                print("\n--- AI EXTRACTED INVOICE DATA ---")
                print(f"Supplier: {data['structured_data']['supplier'].get('name', 'N/A')}")
                print(f"Invoice #: {data['structured_data']['invoice'].get('invoice_number', 'N/A')}")
                print(f"Grand Total: {data['structured_data']['totals'].get('grand_total', 'N/A')}")
                print(f"Fraud Score: {data['fraud_report']['fraud_risk_score']}%")
                
                print("\nFull details are now visible in your Web Dashboard: http://localhost:8080")
            else:
                print("API Error:", response.text)
        except Exception as e:
            print("Failed to connect to backend server. Is it running?", e)
            
        print("\nPress SPACE again to take another, or ESC to exit.")

cap.release()
cv2.destroyAllWindows()
