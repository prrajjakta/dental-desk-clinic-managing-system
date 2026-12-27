import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field, fieldErrors } from "@/components/clinic/common";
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
import type { Tables } from "@/integrations/supabase/types";
import { friendlyError, run } from "@/lib/db";
import { normalizePhone } from "@/lib/format";

const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"] as const;

const schema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Enter the patient's name")
    .max(100, "Keep it under 100 characters"),
  phone: z
    .string()
    .transform((v) => normalizePhone(v))
    .refine((v): v is string => v !== null, "Enter a 10-digit Indian mobile number"),
  age: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= 120), "Age must be 0–120"),
  gender: z.enum(GENDERS),
  allergies: z.string().trim().max(500, "Keep it under 500 characters"),
  medical_conditions: z.string().trim().max(500, "Keep it under 500 characters"),
  notes: z.string().trim().max(1000, "Keep it under 1000 characters"),
});

export function PatientFormDialog({
  open,
  onOpenChange,
  patient,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient?: Tables<"patients"> | undefined;
  onSaved?: ((id: string) => void) | undefined;
}) {
  const { clinic } = useClinic();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    full_name: patient?.full_name ?? "",
    phone: patient?.phone.replace(/^\+91/, "") ?? "",
    age: patient?.age != null ? String(patient.age) : "",
    gender: patient?.gender ?? "Prefer not to say",
    allergies: patient?.allergies ?? "",
    medical_conditions: patient?.medical_conditions ?? "",
    notes: patient?.notes ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = useMutation({
    mutationFn: async (values: z.infer<typeof schema>) => {
      const row = {
        full_name: values.full_name,
        phone: values.phone,
        age: values.age === "" ? null : Number(values.age),
        gender: values.gender,
        allergies: values.allergies,
        medical_conditions: values.medical_conditions,
        notes: values.notes,
      };
      if (patient) {
        await run(
          supabase
            .from("patients")
            .update({ ...row, updated_at: new Date().toISOString() })
            .eq("id", patient.id)
            .select("id")
            .single(),
        );
        return patient.id;
      }
      const created = await run(
        supabase
          .from("patients")
          .insert({ ...row, clinic_id: clinic.id })
          .select("id")
          .single(),
      );
      return created.id;
    },
    onSuccess: async (id) => {
      toast.success(patient ? "Patient updated" : "Patient added");
      await qc.invalidateQueries();
      onOpenChange(false);
      onSaved?.(id);
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{patient ? "Edit patient" : "Add patient"}</DialogTitle>
          <DialogDescription>Contact details and medical background.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = schema.safeParse(form);
            if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
            setErrors({});
            save.mutate(parsed.data);
          }}
        >
          <Field
            label="Full name"
            htmlFor="p-name"
            error={errors["full_name"]}
            className="sm:col-span-2"
          >
            <Input
              id="p-name"
              value={form.full_name}
              onChange={(e) => set("full_name")(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Mobile number" htmlFor="p-phone" error={errors["phone"]}>
            <div className="flex">
              <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                +91
              </span>
              <Input
                id="p-phone"
                inputMode="numeric"
                className="rounded-l-none"
                placeholder="98765 43210"
                value={form.phone}
                onChange={(e) => set("phone")(e.target.value)}
              />
            </div>
          </Field>
          <Field label="Age" htmlFor="p-age" error={errors["age"]}>
            <Input
              id="p-age"
              inputMode="numeric"
              value={form.age}
              onChange={(e) => set("age")(e.target.value)}
            />
          </Field>
          <Field label="Gender" error={errors["gender"]} className="sm:col-span-2">
            <Select value={form.gender} onValueChange={set("gender")}>
              <SelectTrigger aria-label="Gender">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GENDERS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Allergies" htmlFor="p-allergies" error={errors["allergies"]}>
            <Input
              id="p-allergies"
              placeholder="e.g. Penicillin"
              value={form.allergies}
              onChange={(e) => set("allergies")(e.target.value)}
            />
          </Field>
          <Field
            label="Medical conditions"
            htmlFor="p-conditions"
            error={errors["medical_conditions"]}
          >
            <Input
              id="p-conditions"
              placeholder="e.g. Diabetes"
              value={form.medical_conditions}
              onChange={(e) => set("medical_conditions")(e.target.value)}
            />
          </Field>
          <Field label="Notes" htmlFor="p-notes" error={errors["notes"]} className="sm:col-span-2">
            <Textarea
              id="p-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => set("notes")(e.target.value)}
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : patient ? "Save changes" : "Add patient"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
