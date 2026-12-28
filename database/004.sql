-- Guard against an email session changing while a new invoice is in flight.
-- The database still supplies owner_id. The client can only assert the expected owner.
CREATE OR REPLACE FUNCTION public.check_invoice_workspace() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.details ? '_expectedOwner' THEN
  IF NEW.owner_id IS DISTINCT FROM (NEW.details->>'_expectedOwner') THEN
   RAISE EXCEPTION 'Workspace changed' USING ERRCODE='42501';
  END IF;
  NEW.details := NEW.details - '_expectedOwner';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.check_invoice_workspace() FROM PUBLIC;
CREATE OR REPLACE TRIGGER check_invoice_workspace BEFORE INSERT ON public.invoices
 FOR EACH ROW EXECUTE FUNCTION public.check_invoice_workspace();
