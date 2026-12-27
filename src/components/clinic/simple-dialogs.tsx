import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { DayToggles, Field } from "@/components/clinic/common";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useClinic } from "@/hooks/use-clinic";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { friendlyError, run } from "@/lib/db";
import { normalizePhone } from "@/lib/format";

type Result = PromiseLike<{ data: unknown; error: { message: string } | null }>;

function Shell({
  title,
  onClose,
  submit,
  children,
}: {
  title: string;
  onClose: () => void;
  submit: () => Result | string;
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (p: Result) => run(p),
    onSuccess: async () => {
      toast.success("Saved");
      await qc.invalidateQueries();
      onClose();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>All fields are required.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const result = submit();
            if (typeof result === "string") toast.error(result);
            else save.mutate(result);
          }}
        >
          {children}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Text({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  return (
    <Field label={label} htmlFor={label}>
      <Input id={label} value={value} onChange={(e) => set(e.target.value)} />
    </Field>
  );
}

function ActiveBox({ value, set }: { value: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} /> Active
      (available for new bookings)
    </label>
  );
}

export function DentistDialog({
  dentist,
  onClose,
}: {
  dentist: Tables<"dentists"> | undefined;
  onClose: () => void;
}) {
  const { clinic } = useClinic();
  const [name, setName] = useState(dentist?.full_name ?? "");
  const [spec, setSpec] = useState(dentist?.specialization ?? "General Dentistry");
  const [phone, setPhone] = useState(dentist?.phone ?? "");
  const [days, setDays] = useState(dentist?.working_days ?? [1, 2, 3, 4, 5, 6]);
  const [active, setActive] = useState(dentist?.is_active ?? true);
  const submit = () => {
    const mobile = normalizePhone(phone);
    if (!name.trim() || name.length > 100 || !spec.trim()) return "Enter a name and specialization";
    if (!mobile) return "Enter a 10-digit Indian mobile number";
    if (days.length === 0) return "Choose at least one working day";
    const row = {
      full_name: name.trim(),
      specialization: spec.trim(),
      phone: mobile,
      working_days: days,
      is_active: active,
    };
    return dentist
      ? supabase.from("dentists").update(row).eq("id", dentist.id).select("id").single()
      : supabase
          .from("dentists")
          .insert({ ...row, clinic_id: clinic.id })
          .select("id")
          .single();
  };
  return (
    <Shell title={dentist ? "Edit dentist" : "Add dentist"} onClose={onClose} submit={submit}>
      <Text label="Full name" value={name} set={setName} />
      <Text label="Specialization" value={spec} set={setSpec} />
      <Text label="Mobile (+91)" value={phone} set={setPhone} />
      <DayToggles value={days} onChange={setDays} />
      <ActiveBox value={active} set={setActive} />
    </Shell>
  );
}

export function TreatmentDialog({
  treatment,
  onClose,
}: {
  treatment: Tables<"treatments"> | undefined;
  onClose: () => void;
}) {
  const { clinic } = useClinic();
  const [name, setName] = useState(treatment?.name ?? "");
  const [price, setPrice] = useState(treatment ? String(treatment.price) : "");
  const [mins, setMins] = useState(String(treatment?.duration_minutes ?? 30));
  const [active, setActive] = useState(treatment?.is_active ?? true);
  const submit = () => {
    if (!name.trim() || name.length > 100) return "Enter a name";
    if (!price.trim() || !(Number(price) >= 0)) return "Enter a price of ₹0 or more";
    if (!(Number.isInteger(Number(mins)) && Number(mins) >= 15 && Number(mins) <= 240))
      return "Duration must be 15–240 minutes";
    const row = {
      name: name.trim(),
      price: Number(price),
      duration_minutes: Number(mins),
      is_active: active,
    };
    return treatment
      ? supabase.from("treatments").update(row).eq("id", treatment.id).select("id").single()
      : supabase
          .from("treatments")
          .insert({ ...row, clinic_id: clinic.id })
          .select("id")
          .single();
  };
  return (
    <Shell title={treatment ? "Edit treatment" : "Add treatment"} onClose={onClose} submit={submit}>
      <Text label="Name" value={name} set={setName} />
      <Text label="Price (₹)" value={price} set={setPrice} />
      <Text label="Duration (minutes)" value={mins} set={setMins} />
      <ActiveBox value={active} set={setActive} />
    </Shell>
  );
}
