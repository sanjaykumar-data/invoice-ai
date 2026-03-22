import cv2
import numpy as np

# Create a dummy invoice image with a REAL math error
img = np.ones((600, 800, 3), dtype=np.uint8) * 255
font = cv2.FONT_HERSHEY_SIMPLEX

cv2.putText(img, "INVOICE", (300, 50), font, 1.5, (0, 0, 0), 2)
cv2.putText(img, "Supplier: ABC Traders", (50, 100), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "GSTIN: 27AABCU9603R1ZN", (50, 140), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Invoice Number: INV-123456", (50, 180), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Date: 12-March-2023", (50, 220), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Phone: +919876543210", (50, 260), font, 0.8, (0, 0, 0), 2)

cv2.putText(img, "Items:", (50, 320), font, 1, (0, 0, 0), 2)
cv2.putText(img, "1. Item A - HSN123 - Qty 1 - Rate 10000 - Amt 10000", (80, 360), font, 0.6, (0, 0, 0), 2)
cv2.putText(img, "2. Item B - HSN456 - Qty 2 - Rate 5000 - Amt 10000", (80, 400), font, 0.6, (0, 0, 0), 2)

cv2.putText(img, "Sub Total: Rs. 20000", (50, 460), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Tax: Rs. 2000", (50, 500), font, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Grand Total: Rs. 25000", (50, 540), font, 1, (0, 0, 0), 2) # 20000 + 2000 != 25000

cv2.imwrite("dummy_invoice.png", img)
print("Updated 'dummy_invoice.png' with a real math error (22000 != 25000).")
