import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  ConfirmDialog,
  DataState,
  PageHeader,
  AppointmentStatusBadge,
  InvoiceStatusBadge,
} from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { useNavigate } from "@tanstack/react-router";
import { AppointmentDialog } from "@/components/clinic/appointment-dialog";
import { InvoiceCreateDialog } from "@/components/clinic/invoice-dialogs";
import { PatientFormDialog } from "@/components/clinic/patient-form-dialog";
import { RecordDialog } from "@/components/clinic/record-dialog";
import { friendlyError, run } from "@/lib/db";
import { formatDate, formatDateTime, formatINR, formatPhone, invoiceStatus } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/patients/$patientId")({
  head: () => ({ meta: [{ title: "Patient — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { patientId } = Route.useParams();
  const { clinic } = useClinic();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "delete" | "record" | "invoice" | "book" | null>(
    null,
  );
  const query = useQuery({
    queryKey: ["patient", clinic.id, patientId],
    queryFn: () =>
      run(
        supabase
          .from("patients")
          .select(
            "*, appointments(id, scheduled_at, status, dentists(full_name)), treatment_records(id, treated_at, price_at_time, notes, treatments(name)), invoices(id, invoice_number, total_amount, paid_amount)",
          )
          .eq("clinic_id", clinic.id)
          .eq("id", patientId)
          .single(),
      ),
  });
  const remove = useMutation({
    mutationFn: () =>
      run(supabase.from("patients").delete().eq("id", patientId).select("id").single()),
    onSuccess: async () => {
      toast.success("Patient deleted");
      await navigate({ to: "/patients" });
      qc.removeQueries({ queryKey: ["patient", clinic.id, patientId] });
      await qc.invalidateQueries();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const close = () => setDialog(null);
  return (
    <DataState query={query}>
      {(p) => (
        <>
          <PageHeader
            title={p.full_name}
            description={`${formatPhone(p.phone)} · ${p.gender}${p.age != null ? ` · ${p.age} yrs` : ""}`}
          >
            <Button onClick={() => setDialog("book")}>Book</Button>
            <Button variant="outline" onClick={() => setDialog("record")}>
              Record treatment
            </Button>
            <Button variant="outline" onClick={() => setDialog("invoice")}>
              New invoice
            </Button>
            <Button variant="outline" onClick={() => setDialog("edit")}>
              Edit
            </Button>
            <Button variant="destructive" onClick={() => setDialog("delete")}>
              Delete
            </Button>
          </PageHeader>
          <Card className="mb-4">
            <CardContent className="grid gap-3 p-5 text-sm sm:grid-cols-3">
              <p>
                <b>Allergies:</b> {p.allergies || "—"}
              </p>
              <p>
                <b>Conditions:</b> {p.medical_conditions || "—"}
              </p>
              <p>
                <b>Notes:</b> {p.notes || "—"}
              </p>
            </CardContent>
          </Card>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Appointments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {p.appointments.length === 0 && "None yet"}
                {[...p.appointments]
                  .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))
                  .map((a) => (
                    <p key={a.id}>
                      {formatDateTime(a.scheduled_at)} · {a.dentists?.full_name}{" "}
                      <AppointmentStatusBadge status={a.status} />
                    </p>
                  ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Treatment history</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {p.treatment_records.length === 0 && "None yet"}
                {[...p.treatment_records]
                  .sort((a, b) => b.treated_at.localeCompare(a.treated_at))
                  .map((r) => (
                    <p key={r.id}>
                      {formatDate(r.treated_at)} · {r.treatments?.name} ·{" "}
                      {formatINR(r.price_at_time)}
                      <span className="block text-muted-foreground">{r.notes}</span>
                    </p>
                  ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Invoices</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {p.invoices.length === 0 && "None yet"}
                {p.invoices.map((i) => (
                  <p key={i.id}>
                    <Link
                      className="text-primary hover:underline"
                      to="/billing/$invoiceId"
                      params={{ invoiceId: i.id }}
                    >
                      {i.invoice_number}
                    </Link>{" "}
                    · {formatINR(i.total_amount)}{" "}
                    <InvoiceStatusBadge
                      status={invoiceStatus(Number(i.total_amount), Number(i.paid_amount))}
                    />
                  </p>
                ))}
              </CardContent>
            </Card>
          </div>
          {dialog === "edit" && <PatientFormDialog open onOpenChange={close} patient={p} />}
          {dialog === "record" && <RecordDialog open onOpenChange={close} patientId={p.id} />}
          {dialog === "invoice" && (
            <InvoiceCreateDialog open onOpenChange={close} patientId={p.id} />
          )}
          {dialog === "book" && (
            <AppointmentDialog open onOpenChange={close} defaults={{ patientId: p.id }} />
          )}
          <ConfirmDialog
            open={dialog === "delete"}
            onOpenChange={close}
            title="Delete patient?"
            description="Patients with appointments, treatments or invoices cannot be deleted."
            pending={remove.isPending}
            onConfirm={() => remove.mutate()}
          />
        </>
      )}
    </DataState>
  );
}
