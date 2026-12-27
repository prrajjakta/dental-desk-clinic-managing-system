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
import type { Enums } from "@/integrations/supabase/types";
import { dentistsQuery, friendlyError, run, treatmentsQuery } from "@/lib/db";
import {
  dayOfWeek,
  formatClock,
  formatINR,
  istDate,
  istTime,
  timeSlots,
  toIstIso,
} from "@/lib/format";

export type AppointmentInput = {
  id: string;
  patient_id: string;
  dentist_id: string;
  treatment_id: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: Enums<"appointment_status">;
  notes: string;
};

const DURATIONS = [15, 30, 45, 60, 90, 120];
const NONE = "none";

export function AppointmentDialog({
  open,
  onOpenChange,
  appointment,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment?: AppointmentInput | undefined;
  defaults?: { date?: string; time?: string; dentistId?: string; patientId?: string } | undefined;
}) {
  const { clinic } = useClinic();
  const qc = useQueryClient();
  const dentists = useQuery(dentistsQuery(clinic.id));
  const treatments = useQuery(treatmentsQuery(clinic.id));

  const [patientId, setPatientId] = useState(appointment?.patient_id ?? defaults?.patientId ?? "");
  const [dentistId, setDentistId] = useState(appointment?.dentist_id ?? defaults?.dentistId ?? "");
  const [treatmentId, setTreatmentId] = useState(appointment?.treatment_id ?? NONE);
  const [date, setDate] = useState(
    appointment ? istDate(appointment.scheduled_at) : (defaults?.date ?? istDate()),
  );
  const [time, setTime] = useState(
    appointment ? istTime(appointment.scheduled_at) : (defaults?.time ?? ""),
  );
  const [duration, setDuration] = useState(appointment?.duration_minutes ?? 30);
  const [notes, setNotes] = useState(appointment?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const slots = timeSlots(clinic.opening_time, clinic.closing_time, duration);
  const timeOptions = time && !slots.includes(time) ? [time, ...slots].sort() : slots;
  const activeDentists = (dentists.data ?? []).filter((d) => d.is_active || d.id === dentistId);
  const activeTreatments = (treatments.data ?? []).filter(
    (t) => t.is_active || t.id === treatmentId,
  );
  const locked = appointment !== undefined && appointment.status !== "Scheduled";

  const validate = () => {
    const next: Record<string, string> = {};
    if (!patientId) next["patient"] = "Choose a patient";
    if (!dentistId) next["dentist"] = "Choose a dentist";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next["date"] = "Choose a date";
    else if (!clinic.working_days.includes(dayOfWeek(date)))
      next["date"] = "The clinic is closed on this day";
    else {
      const dentist = dentists.data?.find((d) => d.id === dentistId);
      if (dentist && !dentist.working_days.includes(dayOfWeek(date)))
        next["date"] = `${dentist.full_name} doesn't work on this day`;
    }
    if (!time) next["time"] = "Choose a time";
    if (notes.length > 1000) next["notes"] = "Keep it under 1000 characters";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const done = async (message: string) => {
    toast.success(message);
    await qc.invalidateQueries();
    onOpenChange(false);
  };
  const onError = (e: unknown) => toast.error(friendlyError(e));

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        patient_id: patientId,
        dentist_id: dentistId,
        treatment_id: treatmentId === NONE ? null : treatmentId,
        scheduled_at: toIstIso(date, time),
        duration_minutes: duration,
        notes: notes.trim(),
      };
      if (appointment) {
        await run(
          supabase
            .from("appointments")
            .update({ ...row, updated_at: new Date().toISOString() })
            .eq("id", appointment.id)
            .select("id")
            .single(),
        );
      } else {
        await run(
          supabase
            .from("appointments")
            .insert({ ...row, clinic_id: clinic.id })
            .select("id")
            .single(),
        );
      }
    },
    onSuccess: () => done(appointment ? "Appointment updated" : "Appointment booked"),
    onError,
  });

  const setStatus = useMutation({
    mutationFn: async (status: Enums<"appointment_status">) => {
      if (!appointment) return status;
      await run(
        supabase
          .from("appointments")
          .update({ status, updated_at: new Date().toISOString() })
          .eq("id", appointment.id)
          .select("id")
          .single(),
      );
      // A completed visit with a treatment goes into the patient's treatment history, once.
      if (status === "Completed" && appointment.treatment_id) {
        const existing = await run(
          supabase
            .from("treatment_records")
            .select("id")
            .eq("appointment_id", appointment.id)
            .limit(1),
        );
        const treatment = treatments.data?.find((t) => t.id === appointment.treatment_id);
        if (existing.length === 0 && treatment) {
          await run(
            supabase
              .from("treatment_records")
              .insert({
                clinic_id: clinic.id,
                patient_id: appointment.patient_id,
                dentist_id: appointment.dentist_id,
                treatment_id: treatment.id,
                appointment_id: appointment.id,
                treated_at: istDate(appointment.scheduled_at),
                price_at_time: treatment.price,
                notes: appointment.notes,
              })
              .select("id")
              .single(),
          );
        }
      }
      return status;
    },
    onSuccess: (status) =>
      done(
        status === "Completed"
          ? "Marked as completed"
          : status === "Cancelled"
            ? "Appointment cancelled"
            : "Appointment reopened",
      ),
    onError,
  });

  const busy = save.isPending || setStatus.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{appointment ? "Appointment" : "Book appointment"}</DialogTitle>
          <DialogDescription>
            {locked
              ? `This appointment is ${appointment?.status.toLowerCase()}. Reopen it to make changes.`
              : appointment
                ? "Reschedule, update or change its status."
                : "Times are in IST and must fall within clinic hours."}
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
          <Field label="Patient" error={errors["patient"]} className="sm:col-span-2">
            <PatientPicker value={patientId} onChange={setPatientId} disabled={locked} />
          </Field>
          <Field label="Dentist" error={errors["dentist"]}>
            <Select value={dentistId} onValueChange={setDentistId} disabled={locked}>
              <SelectTrigger aria-label="Dentist">
                <SelectValue placeholder={dentists.isPending ? "Loading…" : "Select a dentist"} />
              </SelectTrigger>
              <SelectContent>
                {activeDentists.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Treatment" error={errors["treatment"]}>
            <Select
              value={treatmentId}
              disabled={locked}
              onValueChange={(v) => {
                setTreatmentId(v);
                const t = treatments.data?.find((x) => x.id === v);
                if (t) setDuration(t.duration_minutes);
              }}
            >
              <SelectTrigger aria-label="Treatment">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Not decided yet</SelectItem>
                {activeTreatments.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} · {formatINR(t.price)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Date" htmlFor="a-date" error={errors["date"]}>
            <Input
              id="a-date"
              type="date"
              value={date}
              disabled={locked}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Time" error={errors["time"]}>
            <Select value={time} onValueChange={setTime} disabled={locked}>
              <SelectTrigger aria-label="Time">
                <SelectValue placeholder="Select a time" />
              </SelectTrigger>
              <SelectContent>
                {timeOptions.map((t) => (
                  <SelectItem key={t} value={t}>
                    {formatClock(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Duration" className="sm:col-span-2">
            <Select
              value={String(duration)}
              onValueChange={(v) => setDuration(Number(v))}
              disabled={locked}
            >
              <SelectTrigger aria-label="Duration">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(DURATIONS.includes(duration)
                  ? DURATIONS
                  : [...DURATIONS, duration].sort((a, b) => a - b)
                ).map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {d} minutes
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Notes" htmlFor="a-notes" error={errors["notes"]} className="sm:col-span-2">
            <Textarea
              id="a-notes"
              rows={2}
              value={notes}
              disabled={locked}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <DialogFooter className="gap-2 sm:col-span-2 sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {appointment?.status === "Scheduled" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setStatus.mutate("Completed")}
                  >
                    Mark completed
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    disabled={busy}
                    onClick={() => setStatus.mutate("Cancelled")}
                  >
                    Cancel appointment
                  </Button>
                </>
              ) : appointment ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setStatus.mutate("Scheduled")}
                >
                  Reopen as scheduled
                </Button>
              ) : null}
            </div>
            {locked ? (
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            ) : (
              <Button type="submit" disabled={busy}>
                {save.isPending ? "Saving…" : appointment ? "Save changes" : "Book appointment"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
