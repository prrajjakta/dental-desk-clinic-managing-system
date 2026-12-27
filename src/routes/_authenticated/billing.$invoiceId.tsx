import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataState, PageHeader } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { PaymentDialog } from "@/components/clinic/invoice-dialogs";
import { run } from "@/lib/db";
import { formatDate, formatDateTime, formatINR, formatPhone } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/billing/$invoiceId")({
  head: () => ({ meta: [{ title: "Invoice — Dental Desk" }] }),
  component: Page,
});

function Page() {
  const { invoiceId } = Route.useParams();
  const { clinic } = useClinic();
  const [paying, setPaying] = useState(false);
  const query = useQuery({
    queryKey: ["invoice", clinic.id, invoiceId],
    queryFn: () =>
      run(
        supabase
          .from("invoices")
          .select(
            "*, patients(full_name, phone), invoice_items(id, description, quantity, unit_price), payments(id, amount, method, paid_at)",
          )
          .eq("clinic_id", clinic.id)
          .eq("id", invoiceId)
          .single(),
      ),
  });
  return (
    <DataState query={query}>
      {(inv) => {
        const due = Number(inv.total_amount) - Number(inv.paid_amount);
        return (
          <>
            <PageHeader title={inv.invoice_number}>
              {due > 0 && <Button onClick={() => setPaying(true)}>Record payment</Button>}
              <Button variant="outline" onClick={() => window.print()}>
                Print
              </Button>
            </PageHeader>
            <Card>
              <CardContent className="space-y-4 p-6 text-sm">
                <div className="flex justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold">{clinic.name}</h2>
                    <p>Invoice {inv.invoice_number}</p>
                    <p>Date: {formatDate(inv.invoice_date)}</p>
                    {inv.due_date && <p>Due: {formatDate(inv.due_date)}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{inv.patients?.full_name}</p>
                    <p>{formatPhone(inv.patients?.phone)}</p>
                  </div>
                </div>
                <Table>
                  <TableBody>
                    {inv.invoice_items.map((it) => (
                      <TableRow key={it.id}>
                        <TableCell>{it.description}</TableCell>
                        <TableCell>× {it.quantity}</TableCell>
                        <TableCell className="text-right">
                          {formatINR(Number(it.unit_price) * it.quantity)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="text-right">
                  <p>Total: {formatINR(inv.total_amount)}</p>
                  <p>Paid: {formatINR(inv.paid_amount)}</p>
                  <p className="text-base font-bold">Balance: {formatINR(due)}</p>
                </div>
                {inv.payments.map((p) => (
                  <p key={p.id}>
                    {formatDateTime(p.paid_at)} · {p.method} · {formatINR(p.amount)}
                  </p>
                ))}
                {inv.notes && <p className="text-muted-foreground">{inv.notes}</p>}
              </CardContent>
            </Card>
            {paying && (
              <PaymentDialog open onOpenChange={setPaying} invoiceId={inv.id} outstanding={due} />
            )}
          </>
        );
      }}
    </DataState>
  );
}
