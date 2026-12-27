import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataState, PageHeader, AppointmentStatusBadge } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useClinic } from "@/hooks/use-clinic";
import { createFileRoute } from "@tanstack/react-router";
import { AppointmentDialog, type AppointmentInput } from "@/components/clinic/appointment-dialog";
import { appointmentsRangeQuery } from "@/lib/db";
import { addDays, formatDayLabel, formatTime, istDate, toIstIso, weekStart } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/appointments")({
  head: () => ({ meta: [{ title: "Appointments — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic } = useClinic();
  const [date, setDate] = useState(istDate());
  const [week, setWeek] = useState(false);
  const [editing, setEditing] = useState<AppointmentInput | "new" | null>(null);
  const start = week ? weekStart(date) : date;
  const days = Array.from({ length: week ? 7 : 1 }, (_, i) => addDays(start, i));
  const appts = useQuery(
    appointmentsRangeQuery(clinic.id, toIstIso(start), toIstIso(addDays(start, days.length))),
  );
  const step = week ? 7 : 1;
  return (
    <>
      <PageHeader title="Appointments">
        <Button onClick={() => setEditing("new")}>Book appointment</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setDate(addDays(date, -step))}>
          Previous
        </Button>
        <Input
          type="date"
          className="w-44"
          aria-label="Date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
        <Button variant="outline" onClick={() => setDate(addDays(date, step))}>
          Next
        </Button>
        <Button variant="outline" onClick={() => setDate(istDate())}>
          Today
        </Button>
        <Button variant="secondary" onClick={() => setWeek(!week)}>
          {week ? "Day view" : "Week view"}
        </Button>
      </div>
      <DataState query={appts}>
        {(rows) => (
          <div className={week ? "grid gap-3 md:grid-cols-4 xl:grid-cols-7" : "grid gap-3"}>
            {days.map((day) => {
              const list = rows.filter((a) => istDate(a.scheduled_at) === day);
              return (
                <section key={day} className="rounded-lg border p-3">
                  <h2 className="mb-2 text-sm font-semibold">{formatDayLabel(day)}</h2>
                  {list.length === 0 && (
                    <p className="text-sm text-muted-foreground">No appointments</p>
                  )}
                  {list.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setEditing(a)}
                      className="mb-2 w-full rounded-md border p-2 text-left text-sm hover:bg-accent"
                    >
                      <b>{formatTime(a.scheduled_at)}</b> {a.patients?.full_name}
                      <span className="block text-muted-foreground">
                        {a.dentists?.full_name} · {a.duration_minutes} min
                      </span>
                      <AppointmentStatusBadge status={a.status} />
                    </button>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </DataState>
      {editing && (
        <AppointmentDialog
          open
          onOpenChange={() => setEditing(null)}
          {...(editing === "new" ? { defaults: { date } } : { appointment: editing })}
        />
      )}
    </>
  );
}
