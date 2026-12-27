CREATE TYPE public.clinic_role AS ENUM ('owner', 'receptionist');
CREATE TYPE public.appointment_status AS ENUM ('Scheduled', 'Completed', 'Cancelled');
CREATE TYPE public.payment_method AS ENUM ('Cash', 'UPI', 'Card');
CREATE SEQUENCE public.dental_invoice_serial START WITH 1;

CREATE OR REPLACE FUNCTION public.has_clinic_access(_clinic_id uuid, _owner_only boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.clinic_memberships m WHERE m.clinic_id = _clinic_id AND m.user_id = (select auth.uid()) AND (NOT _owner_only OR m.role = 'owner'::public.clinic_role));
END
$$;
CREATE OR REPLACE FUNCTION public.owner_shares_clinic_with(_target_user uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.clinic_memberships o JOIN public.clinic_memberships p ON p.clinic_id = o.clinic_id WHERE o.user_id = (select auth.uid()) AND o.role = 'owner'::public.clinic_role AND p.user_id = _target_user);
END
$$;

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_name_length CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 100),
  CONSTRAINT profiles_phone_india CHECK (phone IS NULL OR phone ~ '^\+91[0-9]{10}$')
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read_self_or_owner_peer ON public.profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.owner_shares_clinic_with(user_id));

CREATE TABLE public.clinics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id),
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  opening_time time NOT NULL DEFAULT '09:00',
  closing_time time NOT NULL DEFAULT '18:00',
  working_days smallint[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6]::smallint[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, owner_id),
  CONSTRAINT clinic_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT clinic_hours_valid CHECK (opening_time < closing_time),
  CONSTRAINT clinic_days_valid CHECK (cardinality(working_days) > 0 AND working_days <@ ARRAY[0,1,2,3,4,5,6]::smallint[])
);
GRANT SELECT, UPDATE ON public.clinics TO authenticated;
GRANT ALL ON public.clinics TO service_role;
ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;
CREATE POLICY clinics_read_member ON public.clinics FOR SELECT TO authenticated USING (public.has_clinic_access(id, false));
CREATE POLICY clinics_update_owner ON public.clinics FOR UPDATE TO authenticated USING (public.has_clinic_access(id, true)) WITH CHECK (public.has_clinic_access(id, true) AND owner_id = (select auth.uid()));

CREATE TABLE public.clinic_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.clinic_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, user_id),
  UNIQUE (user_id)
);
CREATE INDEX clinic_memberships_clinic_role_idx ON public.clinic_memberships (clinic_id, role);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinic_memberships TO authenticated;
GRANT ALL ON public.clinic_memberships TO service_role;
ALTER TABLE public.clinic_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY memberships_read_self_or_owner ON public.clinic_memberships FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.has_clinic_access(clinic_id, true));
CREATE POLICY memberships_insert_receptionist_owner ON public.clinic_memberships FOR INSERT TO authenticated WITH CHECK (role = 'receptionist' AND public.has_clinic_access(clinic_id, true));
CREATE POLICY memberships_update_receptionist_owner ON public.clinic_memberships FOR UPDATE TO authenticated USING (role = 'receptionist' AND public.has_clinic_access(clinic_id, true)) WITH CHECK (role = 'receptionist' AND public.has_clinic_access(clinic_id, true));
CREATE POLICY memberships_delete_receptionist_owner ON public.clinic_memberships FOR DELETE TO authenticated USING (role = 'receptionist' AND public.has_clinic_access(clinic_id, true));

CREATE TABLE public.clinic_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  invited_email text NOT NULL,
  token text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  invited_by uuid NOT NULL REFERENCES auth.users(id),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invite_status_valid CHECK (status IN ('pending', 'accepted', 'revoked')),
  CONSTRAINT invite_email_valid CHECK (char_length(invited_email) <= 255 AND invited_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);
CREATE INDEX clinic_invites_clinic_status_idx ON public.clinic_invites (clinic_id, status, created_at DESC);
CREATE INDEX clinic_invites_email_idx ON public.clinic_invites (lower(invited_email));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinic_invites TO authenticated;
GRANT ALL ON public.clinic_invites TO service_role;
ALTER TABLE public.clinic_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY invites_owner_manage ON public.clinic_invites FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, true)) WITH CHECK (public.has_clinic_access(clinic_id, true) AND invited_by = (select auth.uid()));

CREATE TABLE public.dentists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  specialization text NOT NULL DEFAULT 'General Dentistry',
  phone text NOT NULL,
  working_days smallint[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6]::smallint[],
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id),
  CONSTRAINT dentist_name_length CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 100),
  CONSTRAINT dentist_phone_india CHECK (phone ~ '^\+91[0-9]{10}$'),
  CONSTRAINT dentist_days_valid CHECK (cardinality(working_days) > 0 AND working_days <@ ARRAY[0,1,2,3,4,5,6]::smallint[])
);
CREATE INDEX dentists_clinic_idx ON public.dentists (clinic_id, full_name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dentists TO authenticated;
GRANT ALL ON public.dentists TO service_role;
ALTER TABLE public.dentists ENABLE ROW LEVEL SECURITY;
CREATE POLICY dentists_clinic_access ON public.dentists FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NOT NULL,
  age smallint,
  gender text NOT NULL DEFAULT 'Prefer not to say',
  allergies text NOT NULL DEFAULT '',
  medical_conditions text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id),
  CONSTRAINT patient_name_length CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 100),
  CONSTRAINT patient_phone_india CHECK (phone ~ '^\+91[0-9]{10}$'),
  CONSTRAINT patient_age_valid CHECK (age IS NULL OR age BETWEEN 0 AND 120),
  CONSTRAINT patient_gender_valid CHECK (gender IN ('Female', 'Male', 'Non-binary', 'Prefer not to say'))
);
CREATE INDEX patients_clinic_name_idx ON public.patients (clinic_id, full_name);
CREATE INDEX patients_clinic_phone_idx ON public.patients (clinic_id, phone);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patients TO authenticated;
GRANT ALL ON public.patients TO service_role;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
CREATE POLICY patients_clinic_access ON public.patients FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.treatments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric(12,2) NOT NULL,
  duration_minutes smallint NOT NULL DEFAULT 30,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id),
  CONSTRAINT treatment_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  CONSTRAINT treatment_price_valid CHECK (price >= 0),
  CONSTRAINT treatment_duration_valid CHECK (duration_minutes BETWEEN 15 AND 240)
);
CREATE INDEX treatments_clinic_active_idx ON public.treatments (clinic_id, is_active, name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatments TO authenticated;
GRANT ALL ON public.treatments TO service_role;
ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;
CREATE POLICY treatments_clinic_access ON public.treatments FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL,
  dentist_id uuid NOT NULL,
  treatment_id uuid,
  scheduled_at timestamptz NOT NULL,
  duration_minutes smallint NOT NULL DEFAULT 30,
  status public.appointment_status NOT NULL DEFAULT 'Scheduled',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id),
  FOREIGN KEY (clinic_id, patient_id) REFERENCES public.patients (clinic_id, id),
  FOREIGN KEY (clinic_id, dentist_id) REFERENCES public.dentists (clinic_id, id),
  FOREIGN KEY (clinic_id, treatment_id) REFERENCES public.treatments (clinic_id, id),
  CONSTRAINT appointment_duration_valid CHECK (duration_minutes BETWEEN 15 AND 240)
);
CREATE INDEX appointments_clinic_time_idx ON public.appointments (clinic_id, scheduled_at DESC);
CREATE INDEX appointments_dentist_time_idx ON public.appointments (clinic_id, dentist_id, scheduled_at);
CREATE INDEX appointments_patient_time_idx ON public.appointments (clinic_id, patient_id, scheduled_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY appointments_clinic_access ON public.appointments FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.treatment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL,
  dentist_id uuid NOT NULL,
  treatment_id uuid NOT NULL,
  appointment_id uuid,
  treated_at date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  notes text NOT NULL DEFAULT '',
  price_at_time numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id),
  FOREIGN KEY (clinic_id, patient_id) REFERENCES public.patients (clinic_id, id),
  FOREIGN KEY (clinic_id, dentist_id) REFERENCES public.dentists (clinic_id, id),
  FOREIGN KEY (clinic_id, treatment_id) REFERENCES public.treatments (clinic_id, id),
  FOREIGN KEY (clinic_id, appointment_id) REFERENCES public.appointments (clinic_id, id),
  CONSTRAINT treatment_record_price_valid CHECK (price_at_time >= 0)
);
CREATE INDEX treatment_records_patient_date_idx ON public.treatment_records (clinic_id, patient_id, treated_at DESC);
CREATE INDEX treatment_records_dentist_date_idx ON public.treatment_records (clinic_id, dentist_id, treated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_records TO authenticated;
GRANT ALL ON public.treatment_records TO service_role;
ALTER TABLE public.treatment_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY treatment_records_clinic_access ON public.treatment_records FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL,
  invoice_number text NOT NULL UNIQUE,
  invoice_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  due_date date,
  total_amount numeric(12,2) NOT NULL,
  paid_amount numeric(12,2) NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id),
  FOREIGN KEY (clinic_id, patient_id) REFERENCES public.patients (clinic_id, id),
  CONSTRAINT invoice_amounts_valid CHECK (total_amount > 0 AND paid_amount >= 0 AND paid_amount <= total_amount),
  CONSTRAINT invoice_due_date_valid CHECK (due_date IS NULL OR due_date >= invoice_date)
);
CREATE INDEX invoices_patient_date_idx ON public.invoices (clinic_id, patient_id, invoice_date DESC);
CREATE INDEX invoices_clinic_date_idx ON public.invoices (clinic_id, invoice_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoices_clinic_access ON public.invoices FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL,
  treatment_record_id uuid,
  description text NOT NULL,
  quantity smallint NOT NULL DEFAULT 1,
  unit_price numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (clinic_id, invoice_id) REFERENCES public.invoices (clinic_id, id) ON DELETE CASCADE,
  FOREIGN KEY (clinic_id, treatment_record_id) REFERENCES public.treatment_records (clinic_id, id),
  CONSTRAINT invoice_item_valid CHECK (char_length(btrim(description)) BETWEEN 1 AND 180 AND quantity BETWEEN 1 AND 100 AND unit_price >= 0)
);
CREATE INDEX invoice_items_invoice_idx ON public.invoice_items (clinic_id, invoice_id);
CREATE INDEX invoice_items_treatment_record_idx ON public.invoice_items (clinic_id, treatment_record_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoice_items_clinic_access ON public.invoice_items FOR ALL TO authenticated USING (public.has_clinic_access(clinic_id, false)) WITH CHECK (public.has_clinic_access(clinic_id, false));

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL,
  method public.payment_method NOT NULL,
  paid_at timestamptz NOT NULL DEFAULT now(),
  notes text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (clinic_id, invoice_id) REFERENCES public.invoices (clinic_id, id) ON DELETE CASCADE,
  CONSTRAINT payment_amount_valid CHECK (amount > 0)
);
CREATE INDEX payments_invoice_idx ON public.payments (clinic_id, invoice_id, paid_at DESC);
GRANT SELECT, INSERT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_read_clinic ON public.payments FOR SELECT TO authenticated USING (public.has_clinic_access(clinic_id, false));
CREATE POLICY payments_insert_clinic ON public.payments FOR INSERT TO authenticated WITH CHECK (public.has_clinic_access(clinic_id, false) AND created_by = (select auth.uid()));

CREATE TABLE public.clinic_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id),
  event_type text NOT NULL,
  summary text NOT NULL,
  entity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clinic_activity_recent_idx ON public.clinic_activity (clinic_id, created_at DESC);
GRANT SELECT ON public.clinic_activity TO authenticated;
GRANT ALL ON public.clinic_activity TO service_role;
ALTER TABLE public.clinic_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY clinic_activity_read_members ON public.clinic_activity FOR SELECT TO authenticated USING (public.has_clinic_access(clinic_id, false));

REVOKE EXECUTE ON FUNCTION public.has_clinic_access(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.owner_shares_clinic_with(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_clinic_access(uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.owner_shares_clinic_with(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_dental_invoice_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.invoice_number IS NULL OR btrim(NEW.invoice_number) = '' THEN
    NEW.invoice_number := 'DD-' || to_char((now() AT TIME ZONE 'Asia/Kolkata')::date, 'YYMMDD') || '-' || lpad(nextval('public.dental_invoice_serial')::text, 5, '0');
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER invoices_assign_number BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.set_dental_invoice_number();

CREATE OR REPLACE FUNCTION public.enforce_dental_appointment_rules()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_open time; v_close time; v_days smallint[]; v_start timestamp; v_end timestamp;
BEGIN
  IF NEW.status = 'Cancelled' THEN RETURN NEW; END IF;
  SELECT c.opening_time, c.closing_time, c.working_days INTO v_open, v_close, v_days FROM public.clinics c WHERE c.id = NEW.clinic_id;
  IF v_open IS NULL THEN RAISE EXCEPTION 'Clinic hours are not configured.'; END IF;
  v_start := NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata';
  v_end := (NEW.scheduled_at + make_interval(mins => NEW.duration_minutes)) AT TIME ZONE 'Asia/Kolkata';
  IF NOT (extract(dow FROM v_start)::smallint = ANY(v_days)) THEN RAISE EXCEPTION 'The clinic is closed on this day.'; END IF;
  IF v_start::time < v_open OR v_end::time > v_close OR v_end::date <> v_start::date THEN RAISE EXCEPTION 'Choose an appointment within clinic hours.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.dentist_id::text, 0));
  IF EXISTS (SELECT 1 FROM public.appointments a WHERE a.clinic_id = NEW.clinic_id AND a.dentist_id = NEW.dentist_id AND a.status <> 'Cancelled'
      AND a.id <> coalesce(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND tstzrange(a.scheduled_at, a.scheduled_at + make_interval(mins => a.duration_minutes), '[)') && tstzrange(NEW.scheduled_at, NEW.scheduled_at + make_interval(mins => NEW.duration_minutes), '[)'))
  THEN RAISE EXCEPTION 'This dentist already has an appointment at that time.'; END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER appointments_validate_rules BEFORE INSERT OR UPDATE OF clinic_id, dentist_id, scheduled_at, duration_minutes, status ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.enforce_dental_appointment_rules();

CREATE OR REPLACE FUNCTION public.enforce_dental_payment_balance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_total numeric(12,2); v_paid numeric(12,2);
BEGIN
  SELECT i.total_amount, i.paid_amount INTO v_total, v_paid FROM public.invoices i WHERE i.id = NEW.invoice_id AND i.clinic_id = NEW.clinic_id FOR UPDATE;
  IF v_total IS NULL THEN RAISE EXCEPTION 'Invoice not found.'; END IF;
  IF v_paid + NEW.amount > v_total THEN RAISE EXCEPTION 'Payment is greater than the outstanding balance.'; END IF;
  UPDATE public.invoices SET paid_amount = paid_amount + NEW.amount WHERE id = NEW.invoice_id AND clinic_id = NEW.clinic_id;
  RETURN NEW;
END
$$;
CREATE TRIGGER payments_enforce_balance BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.enforce_dental_payment_balance();

CREATE OR REPLACE FUNCTION public.log_dental_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_kind text; v_summary text;
BEGIN
  IF TG_TABLE_NAME = 'patients' THEN v_kind := 'patient_added'; v_summary := 'New patient added: ' || NEW.full_name;
  ELSIF TG_TABLE_NAME = 'appointments' THEN
    v_kind := CASE WHEN TG_OP = 'UPDATE' THEN 'appointment_updated' ELSE 'appointment_booked' END;
    v_summary := CASE WHEN TG_OP = 'UPDATE' AND NEW.status = 'Cancelled' THEN 'Appointment cancelled' WHEN TG_OP = 'UPDATE' THEN 'Appointment updated' ELSE 'Appointment scheduled' END;
  ELSIF TG_TABLE_NAME = 'invoices' THEN v_kind := 'invoice_created'; v_summary := 'Invoice ' || NEW.invoice_number || ' created';
  ELSE v_kind := 'payment_recorded'; v_summary := 'Payment recorded: INR ' || to_char(NEW.amount, 'FM999,999,999,990.00'); END IF;
  INSERT INTO public.clinic_activity (clinic_id, actor_user_id, event_type, summary, entity_id) VALUES (NEW.clinic_id, (select auth.uid()), v_kind, v_summary, NEW.id);
  RETURN NEW;
END
$$;
CREATE TRIGGER patients_log_activity AFTER INSERT ON public.patients FOR EACH ROW EXECUTE FUNCTION public.log_dental_activity();
CREATE TRIGGER appointments_log_activity AFTER INSERT OR UPDATE OF status ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.log_dental_activity();
CREATE TRIGGER invoices_log_activity AFTER INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.log_dental_activity();
CREATE TRIGGER payments_log_activity AFTER INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.log_dental_activity();

CREATE OR REPLACE FUNCTION public.handle_dental_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp AS $$
DECLARE v_name text; v_clinic_name text; v_token text; v_clinic uuid; v_invite public.clinic_invites%ROWTYPE;
BEGIN
  v_name := left(coalesce(nullif(btrim(NEW.raw_user_meta_data ->> 'display_name'), ''), split_part(NEW.email, '@', 1), 'Clinic Owner'), 100);
  INSERT INTO public.profiles (user_id, display_name, phone) VALUES (NEW.id, v_name, nullif(NEW.raw_user_meta_data ->> 'phone', '')) ON CONFLICT (user_id) DO NOTHING;
  v_token := nullif(NEW.raw_user_meta_data ->> 'invite_token', '');
  IF v_token IS NOT NULL THEN
    SELECT * INTO v_invite FROM public.clinic_invites i WHERE i.token = v_token AND lower(i.invited_email) = lower(NEW.email) AND i.status = 'pending' AND i.expires_at > now() FOR UPDATE;
    IF v_invite.id IS NULL THEN RAISE EXCEPTION 'This clinic invitation is invalid or expired.'; END IF;
    INSERT INTO public.clinic_memberships (clinic_id, user_id, role) VALUES (v_invite.clinic_id, NEW.id, 'receptionist');
    UPDATE public.clinic_invites SET status = 'accepted', accepted_at = now() WHERE id = v_invite.id;
    RETURN NEW;
  END IF;
  v_clinic_name := left(coalesce(nullif(btrim(NEW.raw_user_meta_data ->> 'clinic_name'), ''), v_name || '''s Dental Clinic'), 120);
  INSERT INTO public.clinics (owner_id, name) VALUES (NEW.id, v_clinic_name) RETURNING id INTO v_clinic;
  INSERT INTO public.clinic_memberships (clinic_id, user_id, role) VALUES (v_clinic, NEW.id, 'owner');
  INSERT INTO public.dentists (clinic_id, full_name, specialization, phone) VALUES
    (v_clinic, 'Dr. Aditi Mehra', 'Orthodontist', '+919876500101'), (v_clinic, 'Dr. Rohan Shah', 'General Dentist', '+919876500102'), (v_clinic, 'Dr. Kavya Iyer', 'Endodontist', '+919876500103');
  INSERT INTO public.patients (clinic_id, full_name, phone, age, gender, allergies, medical_conditions, notes) VALUES
    (v_clinic, 'Ananya Sharma', '+919876540001', 28, 'Female', 'None known', '', 'Prefers morning appointments'),
    (v_clinic, 'Arjun Patel', '+919876540002', 35, 'Male', 'Penicillin', 'Mild hypertension', 'BP checked at each visit'),
    (v_clinic, 'Meera Nair', '+919876540003', 42, 'Female', 'None known', 'Type 2 diabetes', 'Uses a soft-bristle brush'),
    (v_clinic, 'Vikram Joshi', '+919876540004', 19, 'Male', '', '', 'First dental visit'),
    (v_clinic, 'Priya Reddy', '+919876540005', 31, 'Female', 'Latex', '', 'Routine six-month checkup'),
    (v_clinic, 'Rohan Desai', '+919876540006', 47, 'Male', 'None known', 'Acid reflux', 'Sensitive to cold drinks'),
    (v_clinic, 'Ishita Banerjee', '+919876540007', 24, 'Female', '', '', 'Clear aligner consultation'),
    (v_clinic, 'Kabir Khanna', '+919876540008', 8, 'Male', 'None known', '', 'Parent: Neha Khanna'),
    (v_clinic, 'Sanjay Kulkarni', '+919876540009', 58, 'Male', 'Sulfa drugs', 'Type 2 diabetes', 'Bring medication list'),
    (v_clinic, 'Nisha Gupta', '+919876540010', 39, 'Female', 'None known', 'Thyroid condition', 'Follow-up after crown placement'),
    (v_clinic, 'Aditya Menon', '+919876540011', 26, 'Male', '', '', 'Works nearby, prefers evenings'),
    (v_clinic, 'Pooja Verma', '+919876540012', 52, 'Female', 'Aspirin', 'Osteoporosis', 'Discussed gum care'),
    (v_clinic, 'Rahul Chawla', '+919876540013', 33, 'Male', '', 'Asthma', 'Carries inhaler'),
    (v_clinic, 'Sneha Pillai', '+919876540014', 29, 'Female', 'None known', '', 'Whitening consultation'),
    (v_clinic, 'Dev Malhotra', '+919876540015', 63, 'Male', 'None known', 'Hypertension', 'Needs extra time for appointments'),
    (v_clinic, 'Aarav Deshpande', '+919876540016', 12, 'Male', '', '', 'Orthodontic review with parent'),
    (v_clinic, 'Kavita Rao', '+919876540017', 44, 'Female', 'Ibuprofen', '', 'Occasional jaw discomfort'),
    (v_clinic, 'Yash Agarwal', '+919876540018', 22, 'Male', '', '', 'Sports injury, retainers'),
    (v_clinic, 'Diya Fernandes', '+919876540019', 36, 'Female', 'None known', 'Pregnant', 'Please confirm trimester before X-rays'),
    (v_clinic, 'Manish Tiwari', '+919876540020', 51, 'Male', '', 'Type 2 diabetes', 'Morning medication before visit'),
    (v_clinic, 'Tara Mukherjee', '+919876540021', 7, 'Female', 'None known', '', 'Parent: Suman Mukherjee'),
    (v_clinic, 'Nikhil Bhat', '+919876540022', 41, 'Male', '', 'High cholesterol', 'Night guard review'),
    (v_clinic, 'Ritu Saxena', '+919876540023', 30, 'Female', 'Penicillin', '', 'Avoid penicillin-based medication'),
    (v_clinic, 'Omkar Pawar', '+919876540024', 56, 'Male', 'None known', 'Hypertension', 'Needs root canal follow-up'),
    (v_clinic, 'Farah Siddiqui', '+919876540025', 27, 'Female', '', '', 'Prefers UPI for payments'),
    (v_clinic, 'Siddharth Bose', '+919876540026', 16, 'Male', 'None known', '', 'Wisdom tooth monitoring'),
    (v_clinic, 'Lakshmi Krishnan', '+919876540027', 68, 'Female', 'Codeine', 'Arthritis', 'Accessibility support at reception'),
    (v_clinic, 'Kunal Arora', '+919876540028', 38, 'Male', '', 'Sleep apnoea', 'Bring oral appliance'),
    (v_clinic, 'Simran Kaur', '+919876540029', 21, 'Female', 'None known', '', 'Dental cleaning reminder'),
    (v_clinic, 'Harish Nayak', '+919876540030', 49, 'Male', '', 'Gum sensitivity', 'Avoid very cold water during cleaning');
  INSERT INTO public.treatments (clinic_id, name, description, price, duration_minutes) VALUES
    (v_clinic, 'Dental consultation', 'Comprehensive examination and treatment plan', 500, 30), (v_clinic, 'Dental cleaning', 'Scaling and polishing', 1200, 45),
    (v_clinic, 'Tooth filling', 'Composite filling for one tooth', 1800, 45), (v_clinic, 'Root canal treatment', 'Single-tooth endodontic treatment', 6500, 90),
    (v_clinic, 'Tooth extraction', 'Simple extraction under local anaesthesia', 2200, 45), (v_clinic, 'Dental crown', 'Porcelain-fused-to-metal crown', 8500, 60),
    (v_clinic, 'Teeth whitening', 'In-clinic professional whitening', 7000, 60), (v_clinic, 'Orthodontic review', 'Braces or aligner progress review', 750, 30),
    (v_clinic, 'Dental X-ray', 'Digital periapical radiograph', 450, 15);
  INSERT INTO public.treatment_records (clinic_id, patient_id, dentist_id, treatment_id, treated_at, notes, price_at_time)
  SELECT v_clinic,p.id,d.id,t.id,(now() AT TIME ZONE 'Asia/Kolkata')::date - 3,'Routine scaling and oral hygiene advice',t.price FROM public.patients p CROSS JOIN public.dentists d CROSS JOIN public.treatments t WHERE p.clinic_id=v_clinic AND p.full_name='Ananya Sharma' AND d.clinic_id=v_clinic AND d.full_name='Dr. Rohan Shah' AND t.clinic_id=v_clinic AND t.name='Dental cleaning';
  INSERT INTO public.treatment_records (clinic_id, patient_id, dentist_id, treatment_id, treated_at, notes, price_at_time)
  SELECT v_clinic,p.id,d.id,t.id,(now() AT TIME ZONE 'Asia/Kolkata')::date - 9,'Composite restoration on upper right molar',t.price FROM public.patients p CROSS JOIN public.dentists d CROSS JOIN public.treatments t WHERE p.clinic_id=v_clinic AND p.full_name='Arjun Patel' AND d.clinic_id=v_clinic AND d.full_name='Dr. Kavya Iyer' AND t.clinic_id=v_clinic AND t.name='Tooth filling';
  INSERT INTO public.treatment_records (clinic_id, patient_id, dentist_id, treatment_id, treated_at, notes, price_at_time)
  SELECT v_clinic,p.id,d.id,t.id,(now() AT TIME ZONE 'Asia/Kolkata')::date - 17,'Initial orthodontic alignment review',t.price FROM public.patients p CROSS JOIN public.dentists d CROSS JOIN public.treatments t WHERE p.clinic_id=v_clinic AND p.full_name='Ishita Banerjee' AND d.clinic_id=v_clinic AND d.full_name='Dr. Aditi Mehra' AND t.clinic_id=v_clinic AND t.name='Orthodontic review';
  INSERT INTO public.invoices (clinic_id,patient_id,invoice_number,invoice_date,total_amount,paid_amount,created_by,notes) SELECT v_clinic,p.id,'',(now() AT TIME ZONE 'Asia/Kolkata')::date-3,1200,1200,NEW.id,'Paid at reception' FROM public.patients p WHERE p.clinic_id=v_clinic AND p.full_name='Ananya Sharma';
  INSERT INTO public.invoice_items (clinic_id,invoice_id,treatment_record_id,description,quantity,unit_price) SELECT v_clinic,i.id,tr.id,t.name,1,tr.price_at_time FROM public.invoices i JOIN public.patients p ON p.clinic_id=i.clinic_id AND p.id=i.patient_id JOIN public.treatment_records tr ON tr.clinic_id=p.clinic_id AND tr.patient_id=p.id JOIN public.treatments t ON t.clinic_id=tr.clinic_id AND t.id=tr.treatment_id WHERE i.clinic_id=v_clinic AND p.full_name='Ananya Sharma' AND i.total_amount=1200;
  INSERT INTO public.invoices (clinic_id,patient_id,invoice_number,invoice_date,due_date,total_amount,paid_amount,created_by,notes) SELECT v_clinic,p.id,'',(now() AT TIME ZONE 'Asia/Kolkata')::date-9,(now() AT TIME ZONE 'Asia/Kolkata')::date+5,1800,0,NEW.id,'Partial payment received; balance due' FROM public.patients p WHERE p.clinic_id=v_clinic AND p.full_name='Arjun Patel';
  INSERT INTO public.invoice_items (clinic_id,invoice_id,treatment_record_id,description,quantity,unit_price) SELECT v_clinic,i.id,tr.id,t.name,1,tr.price_at_time FROM public.invoices i JOIN public.patients p ON p.clinic_id=i.clinic_id AND p.id=i.patient_id JOIN public.treatment_records tr ON tr.clinic_id=p.clinic_id AND tr.patient_id=p.id JOIN public.treatments t ON t.clinic_id=tr.clinic_id AND t.id=tr.treatment_id WHERE i.clinic_id=v_clinic AND p.full_name='Arjun Patel' AND i.total_amount=1800;
  INSERT INTO public.payments (clinic_id,invoice_id,amount,method,paid_at,created_by) SELECT v_clinic,i.id,500,'UPI',now()-interval '8 days',NEW.id FROM public.invoices i JOIN public.patients p ON p.clinic_id=i.clinic_id AND p.id=i.patient_id WHERE i.clinic_id=v_clinic AND p.full_name='Arjun Patel' AND i.total_amount=1800;
  INSERT INTO public.payments (clinic_id,invoice_id,amount,method,paid_at,created_by) SELECT v_clinic,i.id,1200,'Cash',now()-interval '2 days',NEW.id FROM public.invoices i JOIN public.patients p ON p.clinic_id=i.clinic_id AND p.id=i.patient_id WHERE i.clinic_id=v_clinic AND p.full_name='Ananya Sharma' AND i.total_amount=1200;
  INSERT INTO public.invoices (clinic_id,patient_id,invoice_number,invoice_date,total_amount,paid_amount,created_by,notes) SELECT v_clinic,p.id,'',(now() AT TIME ZONE 'Asia/Kolkata')::date-17,750,0,NEW.id,'Payment pending' FROM public.patients p WHERE p.clinic_id=v_clinic AND p.full_name='Ishita Banerjee';
  INSERT INTO public.invoice_items (clinic_id,invoice_id,treatment_record_id,description,quantity,unit_price) SELECT v_clinic,i.id,tr.id,t.name,1,tr.price_at_time FROM public.invoices i JOIN public.patients p ON p.clinic_id=i.clinic_id AND p.id=i.patient_id JOIN public.treatment_records tr ON tr.clinic_id=p.clinic_id AND tr.patient_id=p.id JOIN public.treatments t ON t.clinic_id=tr.clinic_id AND t.id=tr.treatment_id WHERE i.clinic_id=v_clinic AND p.full_name='Ishita Banerjee' AND i.total_amount=750;
  INSERT INTO public.appointments (clinic_id,patient_id,dentist_id,treatment_id,scheduled_at,duration_minutes,status,notes)
  SELECT v_clinic,p.id,d.id,t.id,(((now() AT TIME ZONE 'Asia/Kolkata')::date + CASE WHEN extract(dow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)=6 THEN 2 ELSE 1 END + time '09:30') AT TIME ZONE 'Asia/Kolkata'),30,'Scheduled','Routine check-up' FROM public.patients p CROSS JOIN public.dentists d CROSS JOIN public.treatments t WHERE p.clinic_id=v_clinic AND p.full_name='Meera Nair' AND d.clinic_id=v_clinic AND d.full_name='Dr. Rohan Shah' AND t.clinic_id=v_clinic AND t.name='Dental consultation';
  INSERT INTO public.appointments (clinic_id,patient_id,dentist_id,treatment_id,scheduled_at,duration_minutes,status,notes)
  SELECT v_clinic,p.id,d.id,t.id,(((now() AT TIME ZONE 'Asia/Kolkata')::date + CASE WHEN extract(dow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)=6 THEN 2 ELSE 1 END + time '10:00') AT TIME ZONE 'Asia/Kolkata'),30,'Scheduled','Orthodontic follow-up' FROM public.patients p CROSS JOIN public.dentists d CROSS JOIN public.treatments t WHERE p.clinic_id=v_clinic AND p.full_name='Ishita Banerjee' AND d.clinic_id=v_clinic AND d.full_name='Dr. Aditi Mehra' AND t.clinic_id=v_clinic AND t.name='Orthodontic review';
  INSERT INTO public.appointments (clinic_id,patient_id,dentist_id,treatment_id,scheduled_at,duration_minutes,status,notes)
  SELECT v_clinic,p.id,d.id,t.id,(((now() AT TIME ZONE 'Asia/Kolkata')::date + CASE WHEN extract(dow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)=6 THEN 2 ELSE 1 END + time '11:00') AT TIME ZONE 'Asia/Kolkata'),45,'Scheduled','Sensitive tooth review' FROM public.patients p CROSS JOIN public.dentists d CROSS JOIN public.treatments t WHERE p.clinic_id=v_clinic AND p.full_name='Rohan Desai' AND d.clinic_id=v_clinic AND d.full_name='Dr. Kavya Iyer' AND t.clinic_id=v_clinic AND t.name='Tooth filling';
  RETURN NEW;
END
$$;
CREATE TRIGGER auth_user_create_dental_clinic AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_dental_signup();