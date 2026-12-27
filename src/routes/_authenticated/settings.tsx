import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { DataState, EmptyState, PageHeader } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { useRouter } from "@tanstack/react-router";
import { DayToggles } from "@/components/clinic/common";
import { friendlyError, run } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Clinic & staff — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic, isOwner, user } = useClinic();
  const qc = useQueryClient();
  const router = useRouter();
  const [form, setForm] = useState({
    name: clinic.name,
    opening_time: clinic.opening_time.slice(0, 5),
    closing_time: clinic.closing_time.slice(0, 5),
    working_days: clinic.working_days,
  });
  const [email, setEmail] = useState("");
  const staff = useQuery({
    queryKey: ["staff", clinic.id],
    enabled: isOwner,
    queryFn: async () => {
      const members = await run(
        supabase.from("clinic_memberships").select("id, user_id, role").eq("clinic_id", clinic.id),
      );
      const profiles = await run(
        supabase
          .from("profiles")
          .select("user_id, display_name")
          .in(
            "user_id",
            members.map((m) => m.user_id),
          ),
      );
      return members.map((m) => ({
        ...m,
        name: profiles.find((p) => p.user_id === m.user_id)?.display_name ?? "Staff",
      }));
    },
  });
  const invites = useQuery({
    queryKey: ["invites", clinic.id],
    enabled: isOwner,
    queryFn: () =>
      run(
        supabase
          .from("clinic_invites")
          .select("*")
          .eq("clinic_id", clinic.id)
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
      ),
  });
  const act = useMutation({
    mutationFn: (fn: () => PromiseLike<{ data: unknown; error: { message: string } | null }>) =>
      run(fn()),
    onSuccess: async () => {
      toast.success("Saved");
      await qc.invalidateQueries();
      await router.invalidate();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  if (!isOwner) return <EmptyState title="Only the clinic owner can manage clinic settings" />;
  const saveClinic = (): void => {
    if (
      !form.name.trim() ||
      form.opening_time >= form.closing_time ||
      form.working_days.length === 0
    ) {
      toast.error("Enter a name, valid hours and at least one working day");
      return;
    }
    act.mutate(() =>
      supabase
        .from("clinics")
        .update({ ...form, name: form.name.trim() })
        .eq("id", clinic.id)
        .select("id")
        .single(),
    );
  };
  const invite = (): void => {
    const to = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
      toast.error("Enter a valid email");
      return;
    }
    act.mutate(() =>
      supabase
        .from("clinic_invites")
        .insert({
          clinic_id: clinic.id,
          invited_email: to,
          token: crypto.randomUUID(),
          invited_by: user.id,
        })
        .select("id")
        .single(),
    );
    setEmail("");
  };
  const copy = (token: string, to: string) => {
    void navigator.clipboard
      .writeText(`${window.location.origin}/auth?invite=${token}&email=${encodeURIComponent(to)}`)
      .then(() => toast.success("Invite link copied"));
  };
  return (
    <>
      <PageHeader title="Clinic & staff" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Clinic profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              aria-label="Clinic name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <div className="flex gap-2">
              <Input
                type="time"
                aria-label="Opening time"
                value={form.opening_time}
                onChange={(e) => setForm({ ...form, opening_time: e.target.value })}
              />
              <Input
                type="time"
                aria-label="Closing time"
                value={form.closing_time}
                onChange={(e) => setForm({ ...form, closing_time: e.target.value })}
              />
            </div>
            <DayToggles
              value={form.working_days}
              onChange={(working_days) => setForm({ ...form, working_days })}
            />
            <Button onClick={saveClinic} disabled={act.isPending}>
              Save
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Staff</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <DataState query={staff}>
              {(rows) =>
                rows.map((m) => (
                  <div key={m.id} className="flex justify-between">
                    <span>
                      {m.name} · <span className="capitalize">{m.role}</span>
                    </span>
                    {m.role === "receptionist" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          window.confirm(`Remove ${m.name}?`) &&
                          act.mutate(() =>
                            supabase
                              .from("clinic_memberships")
                              .delete()
                              .eq("id", m.id)
                              .select("id")
                              .single(),
                          )
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))
              }
            </DataState>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="Receptionist email"
                aria-label="Receptionist email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button onClick={invite}>Invite</Button>
            </div>
            {invites.data?.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {i.invited_email} (until {formatDate(i.expires_at)})
                </span>
                <span className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copy(i.token, i.invited_email)}
                  >
                    Copy link
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      act.mutate(() =>
                        supabase
                          .from("clinic_invites")
                          .update({ status: "revoked" })
                          .eq("id", i.id)
                          .select("id")
                          .single(),
                      )
                    }
                  >
                    Revoke
                  </Button>
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
