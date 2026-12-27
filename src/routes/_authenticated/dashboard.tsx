import { useQuery } from "@tanstack/react-query";
import {
  DataState,
  EmptyState,
  PageHeader,
  AppointmentStatusBadge,
} from "@/components/clinic/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { appointmentsRangeQuery, outstandingQuery, run } from "@/lib/db";
import {
  addDays,
  formatDateTime,
  formatDayLabel,
  formatINR,
  istDate,
  toIstIso,
} from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic } = useClinic();
  const today = istDate();
  const appts = useQuery(
    appointmentsRangeQuery(clinic.id, toIstIso(today), toIstIso(addDays(today, 7))),
  );
  const patients = useQuery({
    queryKey: ["patient-count", clinic.id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("patients")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });
  const due = useQuery(outstandingQuery(clinic.id));
  const activity = useQuery({
    queryKey: ["activity", clinic.id],
    queryFn: () =>
      run(
        supabase
          .from("clinic_activity")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("created_at", { ascending: false })
          .limit(8),
      ),
  });
  const todays = appts.data?.filter(
    (a) => istDate(a.scheduled_at) === today && a.status !== "Cancelled",
  );
  const stats = [
    ["Today's appointments", todays?.length],
    ["Total patients", patients.data],
    ["Pending payments", due.data === undefined ? undefined : formatINR(due.data)],
  ] as const;
  return (
    <>
      <PageHeader title="Dashboard" description={formatDayLabel(today)} />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="text-2xl font-bold">{value ?? "—"}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Next 7 days</CardTitle>
          </CardHeader>
          <CardContent>
            <DataState query={appts} empty={<EmptyState title="No upcoming appointments" />}>
              {(rows) =>
                rows.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 border-b py-2 text-sm last:border-0"
                  >
                    <span>
                      {formatDateTime(a.scheduled_at)} · {a.patients?.full_name} ·{" "}
                      {a.dentists?.full_name}
                    </span>
                    <AppointmentStatusBadge status={a.status} />
                  </div>
                ))
              }
            </DataState>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            <DataState query={activity} empty={<EmptyState title="No activity yet" />}>
              {(rows) =>
                rows.map((r) => (
                  <div key={r.id} className="border-b py-2 text-sm last:border-0">
                    {r.summary}
                    <p className="text-xs text-muted-foreground">{formatDateTime(r.created_at)}</p>
                  </div>
                ))
              }
            </DataState>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
