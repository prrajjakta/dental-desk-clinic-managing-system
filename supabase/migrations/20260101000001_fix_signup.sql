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
  INSERT INTO public.invoices (clinic_id,patient_id,invoice_number,invoice_date,total_amount,paid_amount,created_by,notes) SELECT v_clinic,p.id,'',(now() AT TIME ZONE 'Asia/Kolkata')::date-3,1200,0,NEW.id,'Paid at reception' FROM public.patients p WHERE p.clinic_id=v_clinic AND p.full_name='Ananya Sharma';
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

CREATE OR REPLACE FUNCTION public.clinic_outstanding_total(_clinic_id uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT coalesce(sum(total_amount - paid_amount), 0) FROM public.invoices WHERE clinic_id = _clinic_id
$$;
REVOKE EXECUTE ON FUNCTION public.clinic_outstanding_total(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clinic_outstanding_total(uuid) TO authenticated, service_role;
CREATE INDEX IF NOT EXISTS appointments_treatment_idx ON public.appointments (clinic_id, treatment_id);
CREATE INDEX IF NOT EXISTS treatment_records_appointment_idx ON public.treatment_records (clinic_id, appointment_id);
CREATE INDEX IF NOT EXISTS treatment_records_treatment_idx ON public.treatment_records (clinic_id, treatment_id);
