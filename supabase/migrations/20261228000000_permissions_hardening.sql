-- Remove anonymous and public access to application tables.
REVOKE ALL PRIVILEGES
ON ALL TABLES IN SCHEMA public
FROM anon, PUBLIC;

-- Remove unnecessary structural privileges from authenticated users.
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public
FROM authenticated;

-- Application clients do not need direct sequence access.
REVOKE ALL PRIVILEGES
ON ALL SEQUENCES IN SCHEMA public
FROM anon, authenticated, PUBLIC;

-- Internal trigger functions must not be directly executable by clients.
REVOKE EXECUTE ON FUNCTION public.handle_dental_signup()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.enforce_dental_appointment_rules()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.enforce_dental_payment_balance()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.enforce_dentist_working_day()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.log_dental_activity()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.set_dental_invoice_number()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
FROM PUBLIC, anon, authenticated;
