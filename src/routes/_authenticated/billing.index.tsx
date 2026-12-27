import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { DataState, EmptyState, PageHeader, InvoiceStatusBadge } from "@/components/clinic/common";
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
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { InvoiceCreateDialog } from "@/components/clinic/invoice-dialogs";
import { run } from "@/lib/db";
import { formatDate, formatINR, invoiceStatus } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/billing/")({
  head: () => ({ meta: [{ title: "Billing — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { clinic } = useClinic();
  const [creating, setCreating] = useState(false);
  const invoices = useQuery({
    queryKey: ["invoices", clinic.id],
    queryFn: () =>
      run(
        supabase
          .from("invoices")
          .select(
            "id, invoice_number, invoice_date, total_amount, paid_amount, patients(full_name)",
          )
          .eq("clinic_id", clinic.id)
          .order("created_at", { ascending: false })
          .limit(500),
      ),
  });
  return (
    <>
      <PageHeader title="Billing">
        <Button onClick={() => setCreating(true)}>New invoice</Button>
      </PageHeader>
      <DataState query={invoices} empty={<EmptyState title="No invoices yet" />}>
        {(rows) => (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <Link
                      className="text-primary hover:underline"
                      to="/billing/$invoiceId"
                      params={{ invoiceId: i.id }}
                    >
                      {i.invoice_number}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDate(i.invoice_date)}</TableCell>
                  <TableCell>{i.patients?.full_name}</TableCell>
                  <TableCell>{formatINR(i.total_amount)}</TableCell>
                  <TableCell>{formatINR(Number(i.total_amount) - Number(i.paid_amount))}</TableCell>
                  <TableCell>
                    <InvoiceStatusBadge
                      status={invoiceStatus(Number(i.total_amount), Number(i.paid_amount))}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataState>
      {creating && <InvoiceCreateDialog open onOpenChange={setCreating} />}
    </>
  );
}
