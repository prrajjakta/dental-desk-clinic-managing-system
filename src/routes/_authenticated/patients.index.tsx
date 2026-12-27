import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { DataState, EmptyState, PageHeader } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { PatientFormDialog } from "@/components/clinic/patient-form-dialog";
import { run } from "@/lib/db";
import { formatPhone } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/patients/")({
  head: () => ({ meta: [{ title: "Patients — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic } = useClinic();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const patients = useQuery({
    queryKey: ["patients", clinic.id],
    queryFn: () =>
      run(
        supabase
          .from("patients")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("full_name")
          .limit(1000),
      ),
  });
  const q = search.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return (
    <>
      <PageHeader title="Patients">
        <Button onClick={() => setAdding(true)}>Add patient</Button>
      </PageHeader>
      <Input
        className="mb-4 max-w-sm"
        placeholder="Search name or phone"
        aria-label="Search patients"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <DataState query={patients} empty={<EmptyState title="No patients yet" />}>
        {(all) => {
          const rows = all.filter(
            (p) =>
              p.full_name.toLowerCase().includes(q) || (digits !== "" && p.phone.includes(digits)),
          );
          return rows.length === 0 ? (
            <EmptyState title="No matches" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead>Allergies</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link
                        className="font-medium text-primary hover:underline"
                        to="/patients/$patientId"
                        params={{ patientId: p.id }}
                      >
                        {p.full_name}
                      </Link>
                    </TableCell>
                    <TableCell>{formatPhone(p.phone)}</TableCell>
                    <TableCell>{p.age ?? "—"}</TableCell>
                    <TableCell>{p.allergies || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          );
        }}
      </DataState>
      {adding && <PatientFormDialog open onOpenChange={setAdding} />}
    </>
  );
}
