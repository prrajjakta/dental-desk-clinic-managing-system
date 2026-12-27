import { describe, expect, it } from "vitest";

import {
  addDays,
  formatDate,
  formatINR,
  formatPhone,
  formatTime,
  invoiceStatus,
  istDate,
  istTime,
  normalizePhone,
  timeSlots,
  toIstIso,
  weekStart,
} from "@/lib/format";

describe("Indian formats", () => {
  it("shows rupees with Indian number grouping", () => {
    expect(formatINR(125000)).toBe("₹1,25,000");
    expect(formatINR(1800.5)).toBe("₹1,800.50");
  });

  it("shows dates as DD/MM/YYYY in IST", () => {
    expect(formatDate("2026-12-27")).toBe("27/12/2026");
    // 20:00 UTC is already the next day in India.
    expect(formatDate("2026-12-27T20:00:00Z")).toBe("28/12/2026");
    expect(istDate("2026-12-27T20:00:00Z")).toBe("2026-12-28");
    expect(istTime("2026-12-27T04:00:00Z")).toBe("09:30");
    expect(formatTime(toIstIso("2026-12-28", "09:30")).toLowerCase()).toBe("9:30 am");
  });

  it("accepts Indian mobile numbers only and stores them as +91", () => {
    expect(normalizePhone("98765 40001")).toBe("+919876540001");
    expect(normalizePhone("+91-9876540001")).toBe("+919876540001");
    expect(normalizePhone("09876540001")).toBe("+919876540001");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("1234567890")).toBeNull();
    expect(formatPhone("+919876540001")).toBe("+91 98765 40001");
  });
});

describe("Appointment slots", () => {
  it("offers 30-minute slots that end within clinic hours", () => {
    expect(timeSlots("09:00:00", "11:00:00")).toEqual(["09:00", "09:30", "10:00", "10:30"]);
    expect(timeSlots("09:00:00", "11:00:00", 90)).toEqual(["09:00", "09:30"]);
  });

  it("starts weeks on Monday", () => {
    expect(weekStart("2026-12-27")).toBe("2026-12-21"); // Sunday
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("Invoice status", () => {
  it("is Paid, Partial or Unpaid from the amount received", () => {
    expect(invoiceStatus(1800, 1800)).toBe("Paid");
    expect(invoiceStatus(1800, 500)).toBe("Partial");
    expect(invoiceStatus(1800, 0)).toBe("Unpaid");
  });
});
