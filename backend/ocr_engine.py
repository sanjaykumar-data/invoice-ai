import cv2
import numpy as np
import pytesseract
from PIL import Image
import fitz  # PyMuPDF
import os

# If tesseract is not in your PATH, point directly to the executable:
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

class OCREngine:
    def __init__(self):
        pass

    def preprocess_image(self, image_path):
        """Apply OpenCV preprocessing to improve OCR accuracy."""
        # Load image
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError("Could not read image")

        # 1. Convert to grayscale
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # 2. Remove noise
        denoised = cv2.fastNlMeansDenoising(gray, None, 10, 7, 21)

        # 3. Apply thresholding (Otsu's Binarization)
        _, thresh = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

        # 4. Detect edges (Optional but good for layout)
        edges = cv2.Canny(thresh, 100, 200)

        # 5. Crop / Find contours (Simplified: return the thresh for OCR)
        # In a real scenario, we'd find the largest rectangular contour
        
        # Save temp preprocessed image for debugging/verification
        processed_path = image_path.replace(".", "_processed.")
        cv2.imwrite(processed_path, thresh)
        
        return thresh

    def extract_text_from_image(self, image_path):
        """Extract text using Tesseract."""
        try:
            processed_img = self.preprocess_image(image_path)
            # Use custom config for better results on invoices
            custom_config = r'--oem 3 --psm 6'
            text = pytesseract.image_to_string(processed_img, config=custom_config)
            return text
        except Exception as e:
            return f"OCR Error: {str(e)}"

    def convert_pdf_to_images(self, pdf_path, output_folder):
        """Convert PDF pages to image files."""
        doc = fitz.open(pdf_path)
        image_paths = []
        for i in range(len(doc)):
            page = doc.load_page(i)
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))  # Scale for better OCR
            img_path = os.path.join(output_folder, f"page_{i}.png")
            pix.save(img_path)
            image_paths.append(img_path)
        return image_paths

    def process_file(self, file_path, upload_dir):
        """Handle both PDF and Images."""
        ext = os.path.splitext(file_path)[1].lower()
        full_text = ""
        
        if ext == ".pdf":
            image_paths = self.convert_pdf_to_images(file_path, upload_dir)
            for img_path in image_paths:
                full_text += self.extract_text_from_image(img_path) + "\n"
        elif ext in [".jpg", ".jpeg", ".png"]:
            full_text = self.extract_text_from_image(file_path)
        else:
            raise ValueError("Unsupported file format")
            
        return full_text
