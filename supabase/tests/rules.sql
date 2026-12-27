\set ON_ERROR_STOP on
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-00000000000a','a@x.in','{"clinic_name":"A"}'),('00000000-0000-0000-0000-00000000000b','b@x.in','{"clinic_name":"B"}');
CREATE FUNCTION pg_temp.fails(q text, label text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE q; RAISE EXCEPTION 'NOT BLOCKED: %', label; EXCEPTION WHEN others THEN
  IF SQLERRM LIKE 'NOT BLOCKED%' THEN RAISE; END IF; RETURN 'PASS ' || label || ' (' || SQLERRM || ')'; END $$;
SELECT id AS b_clinic FROM public.clinics WHERE name='B' \gset
SET test.uid = '00000000-0000-0000-0000-00000000000a'; SET ROLE authenticated;
SELECT CASE WHEN count(*)=30 AND count(DISTINCT clinic_id)=1 THEN 'PASS isolation: sees only own patients' ELSE 'FAIL isolation' END FROM public.patients;
SELECT pg_temp.fails(format('INSERT INTO public.patients(clinic_id,full_name,phone) VALUES (%L,''X'',''+919876543210'')', :'b_clinic'), 'cross-clinic insert');
SELECT pg_temp.fails('INSERT INTO public.appointments(clinic_id,patient_id,dentist_id,scheduled_at) SELECT clinic_id,patient_id,dentist_id,scheduled_at FROM public.appointments LIMIT 1', 'double booking');
SELECT pg_temp.fails('UPDATE public.invoices SET paid_amount = total_amount', 'direct invoice edit');
CREATE TEMP TABLE t AS SELECT id, total_amount - paid_amount AS due, clinic_id FROM public.invoices WHERE total_amount = 1800;
INSERT INTO public.payments(clinic_id,invoice_id,amount,method,created_by) SELECT clinic_id,id,100,'Card',auth.uid() FROM t;
SELECT CASE WHEN i.total_amount - i.paid_amount = t.due - 100 THEN 'PASS partial payment updates balance' ELSE 'FAIL balance' END FROM public.invoices i JOIN t USING (id);
SELECT pg_temp.fails('INSERT INTO public.payments(clinic_id,invoice_id,amount,method,created_by) SELECT clinic_id,id,999999,''Cash'',auth.uid() FROM t', 'overpayment');
INSERT INTO public.treatment_records(clinic_id,patient_id,dentist_id,treatment_id,price_at_time)
  SELECT p.clinic_id,p.id,d.id,tr.id,500 FROM public.patients p, public.dentists d, public.treatments tr WHERE p.full_name='Meera Nair' LIMIT 1;
SELECT public.create_invoice(patient_id, ARRAY[id]) IS NOT NULL, 'PASS invoice created' FROM public.treatment_records WHERE price_at_time=500 AND NOT EXISTS (SELECT 1 FROM public.invoice_items i WHERE i.treatment_record_id=treatment_records.id);
SELECT pg_temp.fails('SELECT public.create_invoice(patient_id, ARRAY[id]) FROM public.treatment_records WHERE price_at_time=500', 'billing twice');
SELECT 'outstanding=' || public.clinic_outstanding_total(clinic_id) FROM t;
UPDATE public.dentists SET working_days = '{0}';
SELECT pg_temp.fails('UPDATE public.appointments SET scheduled_at = scheduled_at WHERE status=''Scheduled''', 'dentist day off');
