import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export function friendlyError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/foreign key/i.test(m)) return "This is linked to other records, so it can't be deleted.";
  if (/row-level security|permission denied/i.test(m))
    return "You don't have permission to do that.";
  if (/duplicate key/i.test(m)) return "That already exists.";
  if (/failed to fetch|networkerror/i.test(m))
    return "Couldn't reach the server. Check your connection.";
  return m || "Something went wrong.";
}

/** Awaits a database call and throws on error so React Query can show it. */
export async function run<R extends { data: unknown; error: { message: string } | null }>(
  p: PromiseLike<R>,
): Promise<NonNullable<R["data"]>> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as NonNullable<R["data"]>;
}

export const patientsLiteQuery = (clinicId: string) =>
  queryOptions({
    queryKey: ["patients-lite", clinicId],
    queryFn: () =>
      run(
        supabase
          .from("patients")
          .select("id, full_name, phone")
          .eq("clinic_id", clinicId)
          .order("full_name")
          .limit(1000),
      ),
  });

export const dentistsQuery = (clinicId: string) =>
  queryOptions({
    queryKey: ["dentists", clinicId],
    queryFn: () =>
      run(supabase.from("dentists").select("*").eq("clinic_id", clinicId).order("full_name")),
  });

export const treatmentsQuery = (clinicId: string) =>
  queryOptions({
    queryKey: ["treatments", clinicId],
    queryFn: () =>
      run(supabase.from("treatments").select("*").eq("clinic_id", clinicId).order("name")),
  });

export const outstandingQuery = (clinicId: string) =>
  queryOptions({
    queryKey: ["outstanding", clinicId],
    queryFn: async () =>
      Number(await run(supabase.rpc("clinic_outstanding_total", { _clinic_id: clinicId }))),
  });

export const APPOINTMENT_SELECT =
  "id, patient_id, dentist_id, treatment_id, scheduled_at, duration_minutes, status, notes, patients(full_name, phone), dentists(full_name), treatments(name, price)" as const;

export const appointmentsRangeQuery = (clinicId: string, fromIso: string, toIso: string) =>
  queryOptions({
    queryKey: ["appointments", clinicId, fromIso, toIso],
    queryFn: () =>
      run(
        supabase
          .from("appointments")
          .select(APPOINTMENT_SELECT)
          .eq("clinic_id", clinicId)
          .gte("scheduled_at", fromIso)
          .lt("scheduled_at", toIso)
          .order("scheduled_at")
          .limit(1000),
      ),
  });
