import os
import json
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

class AIProcessor:
    def __init__(self, api_key=None):
        self.api_key = api_key or os.getenv("GROQ_API_KEY")
        if not self.api_key:
            # For hackathon demo, we could allow it to be passed via UI, 
            # but we'll try to get it from env first.
            print("Warning: GROQ_API_KEY not found in environment")
        
        self.client = Groq(api_key=self.api_key) if self.api_key else None

    def extract_json(self, ocr_text):
        """Convert raw OCR text to structured JSON using Llama3 on Groq."""
        if not self.client:
            print("Warning: Groq API key not configured. Using mock data from invoice_artifact.json.")
            try:
                artifact_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "invoice_artifact.json")
                with open(artifact_path, "r") as f:
                    return json.load(f)
            except Exception as e:
                return {"error": f"Groq API key not configured and mock failed: {str(e)}"}

        prompt = f"""
        Extract the following purchase invoice information into a clean JSON structure.
        If a field is missing, leave it as an empty string. Do not invent data.
        Ensure 'items' is a list of objects.
        
        JSON Structure:
        {{
            "supplier": {{ "name": "", "supplier_email": "", "gstin": "", "address": "", "phone": "" }},
            "invoice": {{ "invoice_number": "", "invoice_date": "", "place_of_supply": "", "payment_terms": "" }},
            "items": [ {{ "name": "", "hsn": "", "qty": "", "uom": "", "rate": "", "amount": "" }} ],
            "tax": {{ "cgst": "", "sgst": "", "igst": "" }},
            "totals": {{ "sub_total": "", "tax_total": "", "grand_total": "" }}
        }}

        OCR Text:
        {ocr_text}

        Return ONLY valid JSON.
        """

        try:
            chat_completion = self.client.chat.completions.create(
                messages=[
                    {
                        "role": "system",
                        "content": "You are a specialized invoice processing assistant that only outputs valid JSON."
                    },
                    {
                        "role": "user",
                        "content": prompt,
                    }
                ],
                model="llama-3.1-8b-instant",
                response_format={"type": "json_object"}
            )
            
            result = chat_completion.choices[0].message.content
            return json.loads(result)
        except Exception as e:
            return {"error": f"AI Processing Error: {str(e)}"}

    def extract_json_from_image(self, base64_image):
        """Use Llama Vision model to extract JSON directly from an image."""
        if not self.client:
            print("Warning: Groq API key not configured. Using mock data from invoice_artifact.json.")
            try:
                artifact_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "invoice_artifact.json")
                with open(artifact_path, "r") as f:
                    return json.load(f)
            except Exception as e:
                return {"error": f"Groq API key not configured and mock failed: {str(e)}"}

        prompt = """
        Analyze this handwritten or typed invoice image and extract the information into a clean JSON structure.
        If a field is missing, leave it as an empty string. Do not invent data. Ensure 'items' is a list of objects.
        
        JSON Structure required:
        {
            "supplier": { "name": "", "supplier_email": "", "gstin": "", "address": "", "phone": "" },
            "invoice": { "invoice_number": "", "invoice_date": "", "place_of_supply": "", "payment_terms": "" },
            "items": [ { "name": "", "hsn": "", "qty": "", "uom": "", "rate": "", "amount": "" } ],
            "tax": { "cgst": "", "sgst": "", "igst": "" },
            "totals": { "sub_total": "", "tax_total": "", "grand_total": "" }
        }

        Return ONLY a raw valid JSON object. Do not include markdown code wrappers like ```json.
        """

        try:
            chat_completion = self.client.chat.completions.create(
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/jpeg;base64,{base64_image}",
                                },
                            },
                        ],
                    }
                ],
                model="meta-llama/llama-4-scout-17b-16e-instruct",
            )
            result = chat_completion.choices[0].message.content.strip()
            
            # Clean possible markdown wrap if it ignored the instruction
            if result.startswith("```json"):
                result = result[7:-3].strip()
            elif result.startswith("```"):
                result = result[3:-3].strip()
                
            return json.loads(result)
        except Exception as e:
            return {"error": f"AI Vision Processing Error: {str(e)}"}

    def answer_question(self, question, context_data):
        """AI Chat Assistant logic."""
        if not self.client:
            return "Groq API key not configured."

        prompt = f"""
        Based on the following invoice data, answer the user's question.
        Invoice Data: {json.dumps(context_data)}
        
        Question: {question}
        
        Keep the answer concise and professional.
        """

        try:
            chat_completion = self.client.chat.completions.create(
                messages=[
                    {"role": "system", "content": "You are a financial analyst assistant."},
                    {"role": "user", "content": prompt}
                ],
                model="llama-3.1-8b-instant",
            )
            return chat_completion.choices[0].message.content
        except Exception as e:
            return f"Error: {str(e)}"
