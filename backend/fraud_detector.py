import re

class FraudDetector:
    def __init__(self):
        # In a real app, this might connect to a database to check duplicates
        self.seen_invoice_numbers = set()

    def calculate_fraud_score(self, invoice_data):
        """
        Generate a fraud risk score from 0–100.
        Returns score and list of alerts.
        """
        score = 0
        alerts = []
        
        invoice = invoice_data.get("invoice", {})
        totals = invoice_data.get("totals", {})
        items = invoice_data.get("items", [])
        tax = invoice_data.get("tax", {})

        # 1. Duplicate Invoice Number (Mock check)
        inv_num = invoice.get("invoice_number", "")
        if inv_num in self.seen_invoice_numbers:
            score += 30
            alerts.append(f"Duplicate invoice number detected: {inv_num}")
        
        # 2. Calculation Mismatch
        try:
            subtotal = float(str(totals.get("sub_total", 0)).replace(",", "").replace("₹", "").strip() or 0)
            tax_total = float(str(totals.get("tax_total", 0)).replace(",", "").replace("₹", "").strip() or 0)
            grand_total = float(str(totals.get("grand_total", 0)).replace(",", "").replace("₹", "").strip() or 0)
            
            if abs((subtotal + tax_total) - grand_total) > 1:
                score += 40
                alerts.append("Calculation Mismatch: Subtotal + Tax does not equal Grand Total.")
        except:
            pass

        # 3. Abnormal Product Price (Simple heuristic)
        for item in items:
            try:
                rate = float(str(item.get("rate", 0)).replace(",", "").replace("₹", "").strip() or 0)
                if rate > 100000: # Example threshold
                    score += 15
                    alerts.append(f"Abnormally high item price: {item.get('name')} (₹{rate})")
            except:
                continue

        # 4. Missing GSTIN
        if not invoice_data.get("supplier", {}).get("gstin"):
            score += 25
            alerts.append("Missing Supplier GSTIN.")

        # 5. Very High Invoice Value
        try:
            if grand_total > 500000:
                score += 20
                alerts.append("High value invoice threshold exceeded (₹5,00,000+).")
        except:
            pass

        # Cap score at 100
        score = min(score, 100)
        
        return {
            "fraud_risk_score": score,
            "alerts": alerts,
            "is_high_risk": score >= 70
        }

    def generate_messages(self, fraud_results, invoice_data):
        """Generate auto-alerts based on fraud results."""
        invoice_num = invoice_data.get("invoice", {}).get("invoice_number", "unknown")
        
        messages = {
            "to_seller": None,
            "to_owner": None
        }
        
        if fraud_results["fraud_risk_score"] >= 70:
            messages["to_owner"] = f"Warning: High risk invoice detected ({invoice_num}). Risk Score: {fraud_results['fraud_risk_score']}%"
            
        if any("Mismatch" in a or "Tax" in a for a in fraud_results["alerts"]):
            messages["to_seller"] = f"There appears to be a discrepancy in invoice {invoice_num}. Please verify the tax or total amount."
            
        return messages
