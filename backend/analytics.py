import pandas as pd
import numpy as np
from datetime import datetime

class AnalyticsEngine:
    def __init__(self):
        # In a real app, this would be a database. 
        # For the demo, we'll maintain a list of processed invoice JSONs.
        self.invoice_history = []
        self.alert_history = []
        self.total_alerts = 0

    def add_invoice(self, invoice_data):
        self.invoice_history.append(invoice_data)

    def increment_alerts(self, alert_data=None):
        self.total_alerts += 1
        if alert_data:
            alert_data["timestamp"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            self.alert_history.append(alert_data)

    def get_dashboard_stats(self):
        if not self.invoice_history:
            return {
                "total_invoices": 0,
                "total_spending": 0,
                "top_supplier": "N/A",
                "total_alerts": 0,
                "monthly_spending": [],
                "predicted_next_month": 0
            }

        df_items = []
        df_invoices = []

        for inv in self.invoice_history:
            # Main invoice data
            def clean_float(val):
                if not val: return 0.0
                # Remove everything except digits and dot
                cleaned = "".join(c for c in str(val) if c.isdigit() or c == '.')
                try:
                    return float(cleaned)
                except:
                    return 0.0

            total = clean_float(inv.get("totals", {}).get("grand_total", 0))
            date_str = inv.get("invoice", {}).get("invoice_date", "")
            try:
                # Try to parse common date formats
                date = pd.to_datetime(date_str, fuzzy=True)
            except:
                date = datetime.now()
            
            df_invoices.append({
                "supplier": inv.get("supplier", {}).get("name", "Unknown"),
                "total": total,
                "date": date
            })

            # Items for supplier comparison
            for item in inv.get("items", []):
                rate = clean_float(item.get("rate", 0))
                df_items.append({
                    "item_name": item.get("name", "Unknown").lower().strip(),
                    "supplier": inv.get("supplier", {}).get("name", "Unknown"),
                    "rate": rate
                })

        df_inv = pd.DataFrame(df_invoices)
        df_it = pd.DataFrame(df_items)

        total_spending = df_inv["total"].sum()
        top_supplier = df_inv.groupby("supplier")["total"].sum().idxmax() if not df_inv.empty else "N/A"
        
        # Monthly spending - sorted chronologically
        df_inv['year_month'] = df_inv['date'].dt.to_period('M')
        monthly_grouped = df_inv.groupby('year_month')["total"].sum().reset_index()
        monthly_grouped = monthly_grouped.sort_values('year_month')
        
        # Convert back to readable string format for the frontend
        monthly_grouped['month'] = monthly_grouped['year_month'].dt.strftime('%b %Y')
        monthly_spending = monthly_grouped[['month', 'total']].to_dict('records')

        # Spending Prediction (Simple Linear Regression mockup)
        # In a demo, we can just average the last few months and add a slight trend
        predicted = total_spending / len(self.invoice_history) * 1.1 if self.invoice_history else 0

        return {
            "total_invoices": len(self.invoice_history),
            "total_spending": round(total_spending, 2),
            "top_supplier": top_supplier,
            "total_alerts": self.total_alerts,
            "alert_history": self.alert_history,
            "monthly_spending": monthly_spending,
            "predicted_next_month": round(predicted, 2)
        }

    def get_supplier_comparison(self, product_name):
        """Compare prices for a specific product across suppliers."""
        if not self.invoice_history:
            return []

        df_items = []
        for inv in self.invoice_history:
            for item in inv.get("items", []):
                if product_name.lower() in item.get("name", "").lower():
                    try:
                        rate = float(str(item.get("rate", 0)).replace(",", "").replace("₹", "").strip() or 0)
                        df_items.append({
                            "supplier": inv.get("supplier", {}).get("name", "Unknown"),
                            "rate": rate
                        })
                    except:
                        continue
        
        if not df_items:
            return []

        df = pd.DataFrame(df_items)
        comparison = df.groupby("supplier")["rate"].min().reset_index().sort_values(by="rate")
        return comparison.to_dict('records')
