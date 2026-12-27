import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field, fieldErrors } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

type AuthSearch = { mode?: "signup"; invite?: string; email?: string };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): AuthSearch => {
    const out: AuthSearch = {};
    if (s["mode"] === "signup") out.mode = "signup";
    const invite = s["invite"];
    if (typeof invite === "string" && invite) out.invite = invite;
    const email = s["email"];
    if (typeof email === "string" && email) out.email = email;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Sign in — Dental Desk" },
      {
        name: "description",
        content: "Sign in to your clinic or set up a new one on Dental Desk.",
      },
      { property: "og:title", content: "Sign in — Dental Desk" },
      {
        property: "og:description",
        content: "Sign in to your clinic or set up a new one on Dental Desk.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const signInSchema = z.object({ email, password: z.string().min(1, "Enter your password") });
const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100, "Keep it under 100 characters"),
  clinic: z.string().trim().max(120, "Keep it under 120 characters"),
  email,
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const invited = Boolean(search.invite);
  const [mode, setMode] = useState<"signin" | "signup">(
    invited || search.mode ? "signup" : "signin",
  );
  const [form, setForm] = useState({
    name: "",
    clinic: "",
    email: search.email ?? "",
    password: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async () => {
    if (mode === "signin") {
      const parsed = signInSchema.safeParse(form);
      if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
      setErrors({});
      setBusy(true);
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      setBusy(false);
      if (error) {
        return toast.error(
          /not confirmed/i.test(error.message)
            ? "Please confirm your email first — check your inbox for the link."
            : /invalid login/i.test(error.message)
              ? "Wrong email or password."
              : error.message,
        );
      }
      return void navigate({ to: "/dashboard", replace: true });
    }

    const parsed = signUpSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
    if (!invited && !parsed.data.clinic) return setErrors({ clinic: "Enter your clinic's name" });
    setErrors({});
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth`,
        data: {
          display_name: parsed.data.name,
          ...(invited ? { invite_token: search.invite } : { clinic_name: parsed.data.clinic }),
        },
      },
    });
    setBusy(false);
    if (error) {
      return toast.error(
        /invitation/i.test(error.message) || /database error/i.test(error.message)
          ? invited
            ? "This invitation is invalid, expired, or was sent to a different email address."
            : "We couldn't create your clinic. Please try again."
          : /already registered/i.test(error.message)
            ? "An account with this email already exists. Sign in instead."
            : error.message,
      );
    }
    if (data.session) return void navigate({ to: "/dashboard", replace: true });
    return setSentTo(parsed.data.email);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-9 rounded-lg" />
          <span className="text-lg font-bold text-sidebar-accent-foreground">Dental Desk</span>
        </Link>
        <div>
          <p className="max-w-md text-3xl font-bold leading-tight text-sidebar-accent-foreground">
            Appointments, patients and billing — sorted before the first patient walks in.
          </p>
          <p className="mt-4 max-w-md text-sm text-sidebar-foreground/80">
            New clinics start with sample patients, dentists and invoices so you can explore right
            away.
          </p>
        </div>
        <p className="text-xs text-sidebar-foreground/60">
          Made for independent dental clinics in India
        </p>
      </div>
      <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <img src="/favicon.svg" alt="" className="size-9 rounded-lg" />
            <span className="text-lg font-bold">Dental Desk</span>
          </Link>
          {sentTo ? (
            <div>
              <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <MailCheck className="size-6" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight">Check your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                We sent a confirmation link to{" "}
                <span className="font-medium text-foreground">{sentTo}</span>. Open it to activate
                your account, then sign in.
              </p>
              <Button
                className="mt-6 w-full"
                variant="outline"
                onClick={() => {
                  setSentTo("");
                  setMode("signin");
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight">
                {mode === "signin"
                  ? "Sign in to your clinic"
                  : invited
                    ? "Join your clinic"
                    : "Set up your clinic"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {mode === "signin"
                  ? "Welcome back. Enter your details to continue."
                  : invited
                    ? "You've been invited as a receptionist. Create your account to get started."
                    : "Create an owner account. You can invite your receptionist later."}
              </p>
              <form
                noValidate
                className="mt-6 grid gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                {mode === "signup" ? (
                  <>
                    <Field label="Your name" htmlFor="name" error={errors["name"]}>
                      <Input
                        id="name"
                        autoComplete="name"
                        value={form.name}
                        onChange={set("name")}
                      />
                    </Field>
                    {invited ? null : (
                      <Field label="Clinic name" htmlFor="clinic" error={errors["clinic"]}>
                        <Input
                          id="clinic"
                          placeholder="e.g. Smile Care Dental"
                          value={form.clinic}
                          onChange={set("clinic")}
                        />
                      </Field>
                    )}
                  </>
                ) : null}
                <Field label="Email" htmlFor="email" error={errors["email"]}>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={set("email")}
                  />
                </Field>
                <Field label="Password" htmlFor="password" error={errors["password"]}>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    value={form.password}
                    onChange={set("password")}
                  />
                </Field>
                <Button type="submit" disabled={busy} className="mt-1">
                  {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
                </Button>
              </form>
              <p className="mt-6 text-center text-sm text-muted-foreground">
                {mode === "signin" ? "New to Dental Desk?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                  onClick={() => {
                    setErrors({});
                    setMode(mode === "signin" ? "signup" : "signin");
                  }}
                >
                  {mode === "signin" ? "Set up a clinic" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
