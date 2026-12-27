// Indian formats: INR with Indian grouping, DD/MM/YYYY, IST (UTC+05:30, no DST), +91 phones.
export const IST = "Asia/Kolkata";
export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

export function formatINR(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/** "YYYY-MM-DD" in IST for a timestamp (default: now). */
export function istDate(input: string | Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(input));
}

/** "HH:MM" (24h) in IST for a timestamp. */
export function istTime(input: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(input));
}

/** ISO timestamp for an IST calendar date and wall-clock time. */
export function toIstIso(date: string, time = "00:00"): string {
  return `${date}T${time.slice(0, 5)}:00+05:30`;
}

/** DD/MM/YYYY. Accepts a "YYYY-MM-DD" date or a timestamp (shown in IST). */
export function formatDate(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const d = typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : istDate(input);
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

/** "9:30 am" in IST. */
export function formatTime(input: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(input));
}

export function formatDateTime(input: string | Date): string {
  return `${formatDate(input)}, ${formatTime(input)}`;
}

/** Day of week (0 = Sunday) for a "YYYY-MM-DD" date. */
export function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing the date. */
export function weekStart(date: string): string {
  const dow = dayOfWeek(date);
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

export function formatDayLabel(date: string): string {
  return `${DAY_LABELS[dayOfWeek(date)] ?? ""}, ${formatDate(date)}`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
}

export function minutesToTime(mins: number): string {
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
}

/** "9:30 am" for a 24h "HH:MM" wall-clock time. */
export function formatClock(time: string): string {
  const mins = timeToMinutes(time);
  const h = Math.floor(mins / 60);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(mins % 60)} ${h < 12 ? "am" : "pm"}`;
}

/** Start times (every `step` minutes) where an appointment of `duration` fits inside clinic hours. */
export function timeSlots(open: string, close: string, duration = 30, step = 30): string[] {
  const out: string[] = [];
  const end = timeToMinutes(close);
  for (let t = timeToMinutes(open); t + duration <= end; t += step) out.push(minutesToTime(t));
  return out;
}

/** Normalises an Indian mobile number to +91XXXXXXXXXX, or null when it isn't one. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "—";
  const m = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}

export type InvoiceStatus = "Paid" | "Partial" | "Unpaid";
export function invoiceStatus(total: number, paid: number): InvoiceStatus {
  if (paid >= total) return "Paid";
  return paid > 0 ? "Partial" : "Unpaid";
}
