import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, IndianRupee, ShieldCheck, Users } from "lucide-react";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dental Desk — Clinic manager for dental practices in India" },
      {
        name: "description",
        content:
          "Run your dental clinic from one place: appointments, patient records, treatments and billing in rupees.",
      },
      {
        property: "og:title",
        content: "Dental Desk — Clinic manager for dental practices in India",
      },
      {
        property: "og:description",
        content:
          "Run your dental clinic from one place: appointments, patient records, treatments and billing in rupees.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Appointments",
    text: "Day and week calendars with no double bookings.",
  },
  {
    icon: Users,
    title: "Patient records",
    text: "Allergies, conditions and full treatment history.",
  },
  {
    icon: IndianRupee,
    title: "Billing in ₹",
    text: "Invoices, part payments by Cash, UPI or Card.",
  },
  {
    icon: ShieldCheck,
    title: "Private by clinic",
    text: "Each clinic's data is visible only to its staff.",
  },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-9 rounded-lg" />
          <span className="text-lg font-bold tracking-tight">Dental Desk</span>
        </div>
        <Button asChild variant="outline">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:pt-20">
        <div className="max-w-2xl">
          <p className="mb-4 inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
            For independent dental clinics in India
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            The front desk your clinic has been missing.
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Book appointments, keep patient records, track treatments and collect payments — all in
            one calm, simple workspace.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/auth" search={{ mode: "signup" }}>
                Set up your clinic
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/auth">I already have an account</Link>
            </Button>
          </div>
        </div>
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border bg-card p-5">
              <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="size-5" />
              </div>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
