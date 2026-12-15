import { describe, expect, it } from "vitest";
import { calculateRelationshipDuration } from "@/lib/duration";

describe("Relationship Duration Calculator", () => {
  it("computes exact years, months, days, and total days", () => {
    const start = "2024-05-12T00:00:00+07:00";
    const now = new Date("2026-06-14T12:30:15+07:00");
    const result = calculateRelationshipDuration(start, now);

    expect(result.years).toBe(2);
    expect(result.months).toBe(1);
    expect(result.days).toBe(2);
    expect(result.totalDays).toBeGreaterThan(760);
    expect(result.nextMensiversaryCount).toBe(26);
  });
});
