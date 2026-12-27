BEGIN;
CREATE TABLE public.invoices (
 owner_id text NOT NULL DEFAULT auth.user_id()::text,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 revision integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 details jsonb NOT NULL CHECK (jsonb_typeof(details)='object' AND octet_length(details::text)<=200000 AND
 coalesce(length(trim(details->>'supplier')),0)>0 AND coalesce(length(trim(details->>'number')),0)>0 AND
 coalesce(jsonb_typeof(details->'items'),'')='array' AND coalesce(details->>'status','') IN ('Paid','Unpaid','Review')),
 PRIMARY KEY(owner_id,id)
);
CREATE INDEX invoices_latest ON public.invoices(owner_id,updated_at DESC);
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_invoices ON public.invoices FOR ALL TO authenticated
 USING (owner_id=auth.user_id()::text) WITH CHECK (owner_id=auth.user_id()::text);
REVOKE ALL ON public.invoices FROM public,anonymous,authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, DELETE, INSERT(id,details), UPDATE(details) ON public.invoices TO authenticated;
CREATE FUNCTION public.bump_invoice() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN NEW.revision=OLD.revision+1; NEW.updated_at=clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER next_version BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.bump_invoice();
NOTIFY pgrst, 'reload schema';
COMMIT;
