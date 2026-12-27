-- Dashboard total (was called by the app but never created). RLS applies (invoker).
CREATE OR REPLACE FUNCTION public.clinic_outstanding_total(_clinic_id uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT coalesce(sum(total_amount - paid_amount), 0) FROM public.invoices WHERE clinic_id = _clinic_id
$$;

-- Invoices are created only through this function; totals come from the database.
CREATE OR REPLACE FUNCTION public.create_invoice(_patient_id uuid, _record_ids uuid[], _due_date date DEFAULT NULL, _notes text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_clinic uuid; v_total numeric(12,2); v_count int; v_id uuid;
BEGIN
  SELECT clinic_id INTO v_clinic FROM public.patients WHERE id = _patient_id;
  IF v_clinic IS NULL OR NOT public.has_clinic_access(v_clinic, false) THEN RAISE EXCEPTION 'Patient not found.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_patient_id::text, 1));
  SELECT count(*), sum(price_at_time) INTO v_count, v_total FROM public.treatment_records r
   WHERE r.id = ANY(_record_ids) AND r.clinic_id = v_clinic AND r.patient_id = _patient_id
     AND NOT EXISTS (SELECT 1 FROM public.invoice_items i WHERE i.treatment_record_id = r.id);
  IF v_count = 0 OR v_count <> cardinality(_record_ids) THEN RAISE EXCEPTION 'Some treatments are missing or already billed.'; END IF;
  INSERT INTO public.invoices (clinic_id, patient_id, invoice_number, due_date, total_amount, notes, created_by)
  VALUES (v_clinic, _patient_id, '', _due_date, v_total, left(coalesce(_notes, ''), 1000), auth.uid()) RETURNING id INTO v_id;
  INSERT INTO public.invoice_items (clinic_id, invoice_id, treatment_record_id, description, unit_price)
  SELECT v_clinic, v_id, r.id, left(t.name, 180), r.price_at_time FROM public.treatment_records r
    JOIN public.treatments t ON t.id = r.treatment_id WHERE r.id = ANY(_record_ids);
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_invoice(uuid, uuid[], date, text), public.clinic_outstanding_total(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_invoice(uuid, uuid[], date, text), public.clinic_outstanding_total(uuid) TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.invoices, public.invoice_items FROM authenticated, anon;
REVOKE UPDATE, DELETE ON public.payments FROM authenticated, anon;
-- Staff join only through the invitation trigger.
REVOKE INSERT, UPDATE ON public.clinic_memberships FROM authenticated, anon;

-- Dentist availability is enforced in the database, not only in the form.
CREATE OR REPLACE FUNCTION public.enforce_dentist_working_day()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.status = 'Scheduled' AND NOT EXISTS (SELECT 1 FROM public.dentists d WHERE d.id = NEW.dentist_id AND d.clinic_id = NEW.clinic_id
     AND extract(dow FROM NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata')::smallint = ANY(d.working_days))
  THEN RAISE EXCEPTION 'This dentist does not work on that day.'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER appointments_dentist_day BEFORE INSERT OR UPDATE OF dentist_id, scheduled_at, status ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.enforce_dentist_working_day();
