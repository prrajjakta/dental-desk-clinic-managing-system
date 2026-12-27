import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataState, EmptyState, PageHeader } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { RecordDialog } from "@/components/clinic/record-dialog";
import { TreatmentDialog } from "@/components/clinic/simple-dialogs";
import type { Tables } from "@/integrations/supabase/types";
import { run, treatmentsQuery } from "@/lib/db";
import { formatDate, formatINR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/treatments")({
  head: () => ({ meta: [{ title: "Treatments — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic } = useClinic();
  const treatments = useQuery(treatmentsQuery(clinic.id));
  const records = useQuery({
    queryKey: ["records", clinic.id],
    queryFn: () =>
      run(
        supabase
          .from("treatment_records")
          .select(
            "id, treated_at, price_at_time, patients(full_name), treatments(name), dentists(full_name)",
          )
          .eq("clinic_id", clinic.id)
          .order("treated_at", { ascending: false })
          .limit(100),
      ),
  });
  const [editing, setEditing] = useState<Tables<"treatments"> | "new" | null>(null);
  const [recording, setRecording] = useState(false);
  return (
    <>
      <PageHeader title="Treatments">
        <Button onClick={() => setRecording(true)}>Record treatment</Button>
        <Button variant="outline" onClick={() => setEditing("new")}>
          Add to price list
        </Button>
      </PageHeader>
      <h2 className="mb-2 font-semibold">Price list</h2>
      <DataState query={treatments} empty={<EmptyState title="No treatments yet" />}>
        {(rows) => (
          <Table>
            <TableBody>
              {rows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    {t.name}
                    {t.is_active ? "" : " (inactive)"}
                  </TableCell>
                  <TableCell>{t.duration_minutes} min</TableCell>
                  <TableCell>{formatINR(t.price)}</TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" onClick={() => setEditing(t)}>
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataState>
      <h2 className="mb-2 mt-8 font-semibold">Recent treatment records</h2>
      <DataState query={records} empty={<EmptyState title="No records yet" />}>
        {(rows) => (
          <Table>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatDate(r.treated_at)}</TableCell>
                  <TableCell>{r.patients?.full_name}</TableCell>
                  <TableCell>{r.treatments?.name}</TableCell>
                  <TableCell>{r.dentists?.full_name}</TableCell>
                  <TableCell>{formatINR(r.price_at_time)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataState>
      {editing && (
        <TreatmentDialog
          treatment={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {recording && <RecordDialog open onOpenChange={setRecording} />}
    </>
  );
}
