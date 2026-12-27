BEGIN;
GRANT USAGE ON SCHEMA public TO invoice_google;
GRANT SELECT, INSERT(id,owner_id,details), UPDATE(details), DELETE ON public.invoices TO invoice_google;
CREATE POLICY google_invoices ON public.invoices FOR ALL TO invoice_google
 USING (owner_id = 'google:' || current_setting('invoice.google_sub',true))
 WITH CHECK (owner_id = 'google:' || current_setting('invoice.google_sub',true));
COMMIT;
