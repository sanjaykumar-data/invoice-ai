-- Run as invoice_google after migration 004.
BEGIN;
-- Execute in one transaction. Synthetic fixtures are removed by the savepoint.
SAVEPOINT account_fixture;
SET LOCAL invoice.google_sub = 'test-345c';
SELECT count(*) AS email_visible_to_google FROM public.invoices WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1';
INSERT INTO public.invoices(owner_id,id,details) VALUES ('google:test-345c','5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1','{"supplier":"Synthetic","number":"C","status":"Paid","items":[],"total":"300"}');
UPDATE public.invoices SET details=details||'{"total":"320"}' WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1' AND revision=1;
WITH stale AS (UPDATE public.invoices SET details=details||'{"total":"0"}' WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1' AND revision=1 RETURNING id) SELECT count(*) AS stale_changes FROM stale;
SELECT details->>'number' AS fixture,details->>'total' AS amount,revision,details ? '_expectedOwner' AS marker FROM public.invoices WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1' AND owner_id IN ('invoice-test-345a','invoice-test-345b','google:test-345c') ORDER BY fixture;
SET LOCAL invoice.google_sub = 'test-345d';
SELECT count(*) AS other_google_history FROM public.invoice_versions WHERE invoice_id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1';
WITH removed AS (DELETE FROM public.invoices WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1' RETURNING id) SELECT count(*) AS cross_account_deletes FROM removed;
ROLLBACK TO SAVEPOINT account_fixture;
ROLLBACK;
