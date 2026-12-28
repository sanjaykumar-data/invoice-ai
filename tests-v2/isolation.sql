-- Run as database owner after migration 004.
BEGIN;
-- Execute in one transaction. Synthetic fixtures are removed by the savepoint.
SAVEPOINT account_fixture;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"invoice-test-345a"}';
INSERT INTO public.invoices(id,details) VALUES ('5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1','{"supplier":"Synthetic","number":"A","status":"Review","items":[],"total":"100","_expectedOwner":"invoice-test-345a"}');
UPDATE public.invoices SET details=details||'{"total":"120"}' WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1' AND revision=1;
SET LOCAL request.jwt.claims = '{"sub":"invoice-test-345b"}';
SELECT count(*) AS other_email_visible FROM public.invoices WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1';
INSERT INTO public.invoices(id,details) VALUES ('5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1','{"supplier":"Synthetic","number":"B","status":"Unpaid","items":[],"total":"200","_expectedOwner":"invoice-test-345b"}');
RESET ROLE;
SELECT details->>'number' AS fixture,details->>'total' AS amount,revision,details ? '_expectedOwner' AS marker FROM public.invoices WHERE id='5f2f62e4-ac32-478d-bf9d-f7ce22ddc5d1' AND owner_id IN ('invoice-test-345a','invoice-test-345b','google:test-345c') ORDER BY fixture;
ROLLBACK TO SAVEPOINT account_fixture;
ROLLBACK;
