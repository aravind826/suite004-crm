import { describe, expect, it } from "vitest";
import { addDays, dayBuckets, daysSince, fmtDue, handoverText, internalDue, isOverdue, istDate, istToIso, isoToIstParts } from "@/lib/rules";
import type { Project } from "@/lib/types";

// Mon 21 Dec 2026, 4:00 PM IST
const NOW = Date.parse("2026-12-21T16:00:00+05:30");

const p = (over: Partial<Project>): Project => ({
  id: Math.random().toString(36).slice(2),
  client_id: "c1",
  client_name: "Rilla",
  title: "Video",
  project_type: null,
  aspect_ratio: null,
  status: "In edit",
  prio: "med",
  due_at: null,
  due_time_confirmed: false,
  sent_on: null,
  editor: null,
  pm: "Aravind",
  next_action: null,
  link: null,
  notes: null,
  source: "manual",
  created_at: "2026-12-20T00:00:00Z",
  updated_at: "2026-12-20T00:00:00Z",
  ...over,
});

describe("IST dates", () => {
  it("uses the IST calendar day, not UTC", () => {
    // 11:30 PM UTC on 20 Dec is 5:00 AM IST on 21 Dec
    expect(istDate("2026-12-20T23:30:00Z")).toBe("2026-12-21");
  });
  it("adds days across month ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("round-trips form date and time through IST", () => {
    const iso = istToIso("2026-12-23", "18:30");
    expect(iso).toBe("2026-12-23T13:00:00.000Z");
    expect(isoToIstParts(iso)).toEqual({ date: "2026-12-23", time: "18:30" });
  });
  it("defaults a missing time to end of day IST", () => {
    expect(istToIso("2026-12-23")).toBe("2026-12-23T18:29:00.000Z");
  });
  it("sets the internal deadline one day earlier", () => {
    expect(internalDue("2026-12-23T13:00:00.000Z")).toBe("2026-12-22T13:00:00.000Z");
  });
});

describe("overdue", () => {
  const past = "2026-12-21T09:00:00+05:30";
  it("is overdue when the deadline passed and the move is ours", () => {
    expect(isOverdue(p({ status: "In edit", due_at: past }), NOW)).toBe(true);
    expect(isOverdue(p({ status: "Revisions", due_at: past }), NOW)).toBe(true);
  });
  it("is not overdue while it sits with the client, or once delivered", () => {
    expect(isOverdue(p({ status: "With client", due_at: past }), NOW)).toBe(false);
    expect(isOverdue(p({ status: "Delivered", due_at: past }), NOW)).toBe(false);
  });
  it("needs a deadline", () => {
    expect(isOverdue(p({ status: "In edit" }), NOW)).toBe(false);
  });
});

describe("waiting clock and labels", () => {
  it("counts days since sent in IST", () => {
    expect(daysSince("2026-12-19", NOW)).toBe(2);
    expect(daysSince(null, NOW)).toBeNull();
  });
  it("labels today, tomorrow and unconfirmed times", () => {
    expect(fmtDue("2026-12-21T18:30:00+05:30", true, NOW)).toBe("Today 6:30pm");
    expect(fmtDue("2026-12-22T23:59:00+05:30", false, NOW)).toBe("Tomorrow");
  });
});

describe("day buckets", () => {
  it("puts each active project in exactly one column", () => {
    const list = [
      p({ id: "late", status: "In edit", due_at: "2026-12-21T10:00:00+05:30" }),
      p({ id: "today", status: "In edit", due_at: "2026-12-21T20:00:00+05:30" }),
      p({ id: "wait", status: "With client", sent_on: "2026-12-18" }),
      p({ id: "next", status: "Brief", due_at: "2026-12-24T12:00:00+05:30" }),
      p({ id: "hold", status: "On hold" }),
      p({ id: "done", status: "Delivered" }),
    ];
    const b = dayBuckets(list, NOW);
    expect(b.overdue.map((x) => x.id)).toEqual(["late"]);
    expect(b.today.map((x) => x.id)).toEqual(["today"]);
    expect(b.waiting.map((x) => x.id)).toEqual(["wait"]);
    expect(b.next.map((x) => x.id)).toEqual(["next"]);
  });
});

describe("handover", () => {
  const list = [
    p({ client_name: "Nike Golf (NOVA)", title: "Bucket Challenge", editor: "Yatharth", status: "In edit", next_action: "v6 fix", prio: "high", due_at: "2026-12-21T21:30:00+05:30", due_time_confirmed: true }),
    p({ client_name: "Vega 24", title: "Solvea v4", status: "With client", sent_on: "2026-12-21" }),
    p({ client_name: "Tiff", title: "Taco Bell", status: "Delivered", updated_at: "2026-12-21T10:00:00Z" }),
    p({ client_name: "Krane", title: "Old thing", status: "Delivered", updated_at: "2026-12-01T10:00:00Z" }),
  ];
  it("writes the email in Aravind's format", () => {
    const t = handoverText(list, "email", NOW);
    expect(t.startsWith("Premium Clients Handover - 21/12/26\n\nHi Prajjwal,")).toBe(true);
    expect(t).toContain("Bucket Challenge - Yatharth - v6 fix due 9:30pm IST 🔴");
    expect(t).toContain("Solvea v4 shared ✅, awaiting feedback 🟡");
    expect(t).toContain("Taco Bell - Delivered ✅");
    expect(t).not.toContain("Old thing");
    expect(t.endsWith("Thank you!")).toBe(true);
  });
  it("writes the short WhatsApp version", () => {
    const t = handoverText(list, "wa", NOW);
    expect(t.split("\n")[0]).toBe("Premium Clients Handover - 21/12");
    expect(t).toContain("Vega 24 - Solvea v4 shared ✅, awaiting feedback 🟡");
    expect(t.endsWith("Full handover on email")).toBe(true);
  });
});
