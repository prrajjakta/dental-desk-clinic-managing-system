import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { DataState, EmptyState, Field } from "@/components/clinic/common";
import { PatientPicker } from "@/components/clinic/patient-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import { Constants, type Enums } from "@/integrations/supabase/types";
import { friendlyError, run } from "@/lib/db";
import { formatDate, formatINR, istDate } from "@/lib/format";

/** Creates an invoice from a patient's treatments that haven't been billed yet. */
export function InvoiceCreateDialog({
  open,
  onOpenChange,
  patientId: fixedPatientId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId?: string | undefined;
}) {
  const { clinic } = useClinic();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [patientId, setPatientId] = useState(fixedPatientId ?? "");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const unbilled = useQuery({
    queryKey: ["unbilled-records", clinic.id, patientId],
    enabled: patientId !== "",
    queryFn: async () => {
      const rows = await run(
        supabase
          .from("treatment_records")
          .select(
            "id, treated_at, price_at_time, treatments(name), dentists(full_name), invoice_items(id)",
          )
          .eq("clinic_id", clinic.id)
          .eq("patient_id", patientId)
          .order("treated_at", { ascending: false }),
      );
      return rows.filter((r) => r.invoice_items.length === 0);
    },
  });

  const chosen = (unbilled.data ?? []).filter((r) => !excluded.includes(r.id));
  const total = chosen.reduce((sum, r) => sum + Number(r.price_at_time), 0);

  const create = useMutation({
    mutationFn: () =>
      run(
        supabase.rpc("create_invoice", {
          _patient_id: patientId,
          _record_ids: chosen.map((r) => r.id),
          _notes: notes.trim(),
          ...(dueDate ? { _due_date: dueDate } : {}),
        }),
      ),
    onSuccess: async (invoiceId) => {
      toast.success("Invoice created");
      await qc.invalidateQueries();
      onOpenChange(false);
      void navigate({ to: "/billing/$invoiceId", params: { invoiceId } });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const submit = () => {
    if (!patientId) return setError("Choose a patient");
    if (chosen.length === 0) return setError("Select at least one treatment");
    if (total <= 0) return setError("The invoice total must be more than ₹0");
    if (dueDate && dueDate < istDate()) return setError("The due date can't be in the past");
    setError("");
    create.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create invoice</DialogTitle>
          <DialogDescription>Bill a patient for treatments they've received.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {fixedPatientId ? null : (
            <Field label="Patient">
              <PatientPicker
                value={patientId}
                onChange={(id) => {
                  setPatientId(id);
                  setExcluded([]);
                }}
              />
            </Field>
          )}
          {patientId ? (
            <DataState
              query={unbilled}
              rows={3}
              empty={
                <EmptyState title="Nothing to bill">
                  This patient has no unbilled treatments. Record a treatment first.
                </EmptyState>
              }
            >
              {(rows) => (
                <div className="divide-y rounded-lg border">
                  {rows.map((r) => (
                    <label
                      key={r.id}
                      className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm"
                    >
                      <Checkbox
                        checked={!excluded.includes(r.id)}
                        onCheckedChange={(on) =>
                          setExcluded((x) => (on ? x.filter((id) => id !== r.id) : [...x, r.id]))
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {r.treatments?.name ?? "Treatment"}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {formatDate(r.treated_at)} · {r.dentists?.full_name ?? ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatINR(r.price_at_time)}
                      </span>
                    </label>
                  ))}
                  <div className="flex items-center justify-between bg-muted/50 px-3 py-2.5 text-sm font-semibold">
                    <span>Total</span>
                    <span className="tabular-nums">{formatINR(total)}</span>
                  </div>
                </div>
              )}
            </DataState>
          ) : null}
          <Field label="Due date (optional)" htmlFor="i-due">
            <Input
              id="i-due"
              type="date"
              min={istDate()}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
          <Field label="Notes (optional)" htmlFor="i-notes">
            <Textarea
              id="i-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={create.isPending} onClick={submit}>
            {create.isPending ? "Creating…" : "Create invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Records a full or partial payment against an invoice. */
export function PaymentDialog({
  open,
  onOpenChange,
  invoiceId,
  outstanding,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  outstanding: number;
}) {
  const { clinic, user } = useClinic();
  const qc = useQueryClient();
  const [amount, setAmount] = useState(String(outstanding));
  const [method, setMethod] = useState<Enums<"payment_method">>("UPI");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const pay = useMutation({
    mutationFn: () =>
      run(
        supabase
          .from("payments")
          .insert({
            clinic_id: clinic.id,
            invoice_id: invoiceId,
            amount: Number(amount),
            method,
            notes: notes.trim(),
            created_by: user.id,
          })
          .select("id")
          .single(),
      ),
    onSuccess: async () => {
      toast.success("Payment recorded");
      await qc.invalidateQueries();
      onOpenChange(false);
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>Outstanding balance: {formatINR(outstanding)}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(amount);
            if (amount.trim() === "" || !Number.isFinite(n) || n <= 0)
              return setError("Enter an amount more than ₹0");
            if (n > outstanding)
              return setError(`The most that can be paid is ${formatINR(outstanding)}`);
            if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()))
              return setError("Use at most two decimal places");
            setError("");
            pay.mutate();
          }}
        >
          <Field label="Amount (₹)" htmlFor="pay-amount" error={error || undefined}>
            <Input
              id="pay-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Method">
            <Select value={method} onValueChange={(v) => setMethod(v as Enums<"payment_method">)}>
              <SelectTrigger aria-label="Method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Constants.public.Enums.payment_method.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Notes (optional)" htmlFor="pay-notes">
            <Input
              id="pay-notes"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pay.isPending}>
              {pay.isPending ? "Saving…" : "Record payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
