BEGIN;
CREATE TABLE public.invoice_versions (
 owner_id text NOT NULL, invoice_id uuid NOT NULL, revision integer NOT NULL,
 saved_at timestamptz NOT NULL, details jsonb NOT NULL,
 PRIMARY KEY(owner_id,invoice_id,revision),
 FOREIGN KEY(owner_id,invoice_id) REFERENCES public.invoices(owner_id,id) ON DELETE CASCADE
);
ALTER TABLE public.invoice_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.invoice_versions FROM public,anonymous,authenticated,invoice_google;
GRANT SELECT ON public.invoice_versions TO authenticated,invoice_google;
CREATE POLICY own_history ON public.invoice_versions FOR SELECT TO authenticated USING(owner_id=auth.user_id()::text);
CREATE POLICY google_history ON public.invoice_versions FOR SELECT TO invoice_google USING(owner_id='google:'||current_setting('invoice.google_sub',true));
CREATE FUNCTION public.save_invoice_version() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO public.invoice_versions VALUES(OLD.owner_id,OLD.id,OLD.revision,OLD.updated_at,OLD.details);
 DELETE FROM public.invoice_versions WHERE owner_id=OLD.owner_id AND invoice_id=OLD.id AND revision<=OLD.revision-10;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.save_invoice_version() FROM public;
CREATE TRIGGER track_invoice_edit AFTER UPDATE OF details ON public.invoices FOR EACH ROW WHEN (OLD.details IS DISTINCT FROM NEW.details) EXECUTE FUNCTION public.save_invoice_version();
NOTIFY pgrst,'reload schema';
COMMIT;
