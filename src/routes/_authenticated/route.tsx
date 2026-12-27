import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Stethoscope,
  ClipboardList,
  Users,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";

async function loadMembership(userId: string) {
  const [membership, profile] = await Promise.all([
    supabase
      .from("clinic_memberships")
      .select("role, clinics(*)")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("profiles").select("display_name").eq("user_id", userId).maybeSingle(),
  ]);
  if (membership.error) throw new Error(membership.error.message);
  return {
    role: membership.data?.role ?? null,
    clinic: membership.data?.clinics ?? null,
    displayName: profile.data?.display_name ?? "",
  };
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const userId = data.user.id;
    const membership = await context.queryClient.fetchQuery({
      queryKey: ["membership", userId],
      queryFn: () => loadMembership(userId),
      staleTime: 60_000,
    });
    return { user: { id: userId, email: data.user.email ?? "" }, ...membership };
  },
  component: ClinicLayout,
});

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/appointments", label: "Appointments", icon: CalendarDays },
  { to: "/patients", label: "Patients", icon: Users },
  { to: "/dentists", label: "Dentists", icon: Stethoscope },
  { to: "/treatments", label: "Treatments", icon: ClipboardList },
  { to: "/billing", label: "Billing", icon: IndianRupee },
] as const;

function ClinicLayout() {
  const { clinic, role, displayName, user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  const linkClass =
    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
  const activeClass = "bg-sidebar-accent text-sidebar-accent-foreground";

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <img src="/favicon.svg" alt="" className="size-9 shrink-0 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate font-bold text-sidebar-accent-foreground">Dental Desk</p>
          <p className="truncate text-xs text-sidebar-foreground/70">
            {clinic?.name ?? "No clinic"}
          </p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={linkClass}
            activeProps={{ className: activeClass }}
            onClick={() => setMenuOpen(false)}
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </Link>
        ))}
        {role === "owner" ? (
          <Link
            to="/settings"
            className={linkClass}
            activeProps={{ className: activeClass }}
            onClick={() => setMenuOpen(false)}
          >
            <Settings className="size-4 shrink-0" />
            Clinic &amp; staff
          </Link>
        ) : null}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <div className="px-2 pb-2">
          <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">
            {displayName || user.email}
          </p>
          <p className="truncate text-xs capitalize text-sidebar-foreground/70">
            {role ?? "No role"}
          </p>
        </div>
        <button type="button" onClick={() => void signOut()} className={`${linkClass} w-full`}>
          <LogOut className="size-4 shrink-0" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block print:hidden">
        {sidebar}
      </aside>
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background px-4 py-3 lg:hidden print:hidden">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 border-0 p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            {sidebar}
          </SheetContent>
        </Sheet>
        <img src="/favicon.svg" alt="" className="size-7 rounded-md" />
        <span className="truncate font-bold">{clinic?.name ?? "Dental Desk"}</span>
      </header>
      <main className="lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0">
          {clinic && role ? (
            <Outlet />
          ) : (
            <div className="mx-auto max-w-md py-20 text-center">
              <h1 className="text-xl font-bold">No clinic linked to this account</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Your access may have been removed. Ask your clinic owner for a new invitation.
              </p>
              <Button className="mt-6" variant="outline" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
