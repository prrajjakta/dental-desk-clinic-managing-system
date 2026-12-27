import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Field } from "@/components/clinic/common";
import { PatientPicker } from "@/components/clinic/patient-picker";
import { Button } from "@/components/ui/button";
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
import { dentistsQuery, friendlyError, run, treatmentsQuery } from "@/lib/db";
import { istDate } from "@/lib/format";

/** Records a treatment a patient received. */
export function RecordDialog({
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
  const dentists = useQuery(dentistsQuery(clinic.id));
  const treatments = useQuery(treatmentsQuery(clinic.id));
  const [patientId, setPatientId] = useState(fixedPatientId ?? "");
  const [dentistId, setDentistId] = useState("");
  const [treatmentId, setTreatmentId] = useState("");
  const [date, setDate] = useState(istDate());
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () =>
      run(
        supabase
          .from("treatment_records")
          .insert({
            clinic_id: clinic.id,
            patient_id: patientId,
            dentist_id: dentistId,
            treatment_id: treatmentId,
            treated_at: date,
            price_at_time: Number(price),
            notes: notes.trim(),
          })
          .select("id")
          .single(),
      ),
    onSuccess: async () => {
      toast.success("Treatment recorded");
      await qc.invalidateQueries();
      onOpenChange(false);
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const validate = () => {
    const next: Record<string, string> = {};
    if (!patientId) next["patient"] = "Choose a patient";
    if (!dentistId) next["dentist"] = "Choose a dentist";
    if (!treatmentId) next["treatment"] = "Choose a treatment";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next["date"] = "Choose a date";
    else if (date > istDate()) next["date"] = "The date can't be in the future";
    if (price.trim() === "" || !Number.isFinite(Number(price)) || Number(price) < 0)
      next["price"] = "Enter a price of ₹0 or more";
    if (notes.length > 1000) next["notes"] = "Keep it under 1000 characters";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record a treatment</DialogTitle>
          <DialogDescription>
            Adds to the patient's history and can be billed later.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (validate()) save.mutate();
          }}
        >
          {fixedPatientId ? null : (
            <Field label="Patient" error={errors["patient"]} className="sm:col-span-2">
              <PatientPicker value={patientId} onChange={setPatientId} />
            </Field>
          )}
          <Field label="Treatment" error={errors["treatment"]} className="sm:col-span-2">
            <Select
              value={treatmentId}
              onValueChange={(v) => {
                setTreatmentId(v);
                const t = treatments.data?.find((x) => x.id === v);
                if (t) setPrice(String(t.price));
              }}
            >
              <SelectTrigger aria-label="Treatment">
                <SelectValue
                  placeholder={treatments.isPending ? "Loading…" : "Select a treatment"}
                />
              </SelectTrigger>
              <SelectContent>
                {(treatments.data ?? [])
                  .filter((t) => t.is_active)
                  .map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Dentist" error={errors["dentist"]} className="sm:col-span-2">
            <Select value={dentistId} onValueChange={setDentistId}>
              <SelectTrigger aria-label="Dentist">
                <SelectValue placeholder={dentists.isPending ? "Loading…" : "Select a dentist"} />
              </SelectTrigger>
              <SelectContent>
                {(dentists.data ?? [])
                  .filter((d) => d.is_active)
                  .map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.full_name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Date" htmlFor="r-date" error={errors["date"]}>
            <Input
              id="r-date"
              type="date"
              max={istDate()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Price (₹)" htmlFor="r-price" error={errors["price"]}>
            <Input
              id="r-price"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Field label="Notes" htmlFor="r-notes" error={errors["notes"]} className="sm:col-span-2">
            <Textarea
              id="r-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Record treatment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
