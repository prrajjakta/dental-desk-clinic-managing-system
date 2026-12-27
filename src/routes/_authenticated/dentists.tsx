import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataState, EmptyState, PageHeader, formatDays } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClinic } from "@/hooks/use-clinic";
import { createFileRoute } from "@tanstack/react-router";
import { DentistDialog } from "@/components/clinic/simple-dialogs";
import type { Tables } from "@/integrations/supabase/types";
import { dentistsQuery } from "@/lib/db";
import { formatPhone } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dentists")({
  head: () => ({ meta: [{ title: "Dentists — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic } = useClinic();
  const dentists = useQuery(dentistsQuery(clinic.id));
  const [editing, setEditing] = useState<Tables<"dentists"> | "new" | null>(null);
  return (
    <>
      <PageHeader title="Dentists">
        <Button onClick={() => setEditing("new")}>Add dentist</Button>
      </PageHeader>
      <DataState query={dentists} empty={<EmptyState title="No dentists yet" />}>
        {(rows) => (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Specialization</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Working days</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    {d.full_name}
                    {d.is_active ? "" : " (inactive)"}
                  </TableCell>
                  <TableCell>{d.specialization}</TableCell>
                  <TableCell>{formatPhone(d.phone)}</TableCell>
                  <TableCell>{formatDays(d.working_days)}</TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" onClick={() => setEditing(d)}>
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataState>
      {editing && (
        <DentistDialog
          dentist={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
