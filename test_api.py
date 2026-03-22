import cv2
import numpy as np
import requests

# 1. Create a dummy invoice image
img = np.ones((600, 800, 3), dtype=np.uint8) * 255
font = cv2.FONT_HERSHEY_SIMPLEX

cv2.putText(img, "INVOICE", (300, 50), font, 1.5, (0, 0, 0), 2)
cv2.putText(img, "Supplier: ABC Traders", (50, 100), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "GSTIN: 27AABCU9603R1ZN", (50, 140), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Invoice Number: INV-2023-001", (50, 180), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Date: 12-March-2023", (50, 220), font, 0.8, (0, 0, 0), 2)

cv2.putText(img, "Items:", (50, 280), font, 1, (0, 0, 0), 2)
cv2.putText(img, "1. Cotton Fabric - Rs. 150000", (80, 320), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "2. Silk Threads - Rs. 5000", (80, 360), font, 0.8, (0, 0, 0), 2)

cv2.putText(img, "Total Tax: Rs. 15000", (50, 420), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Grand Total: Rs. 170000", (50, 460), font, 0.8, (0, 0, 0), 2) # Adding calculation mismatch on purpose to see fraud detection (155000 != 170000)

cv2.imwrite("dummy_invoice.png", img)

# 2. Test the API
print("Testing API upload endpoint...")
url = "http://localhost:8000/upload-invoice"
files = {'file': open('dummy_invoice.png', 'rb')}

response = requests.post(url, files=files)
if response.status_code == 200:
    print("SUCCESS! API responded with:")
    print(response.json())
else:
    print("FAILED! Status Code:", response.status_code)
    print(response.text)
