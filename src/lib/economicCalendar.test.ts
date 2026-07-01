import { describe, expect, it } from "vitest";
import { applyEconomicConsensusValues, applyEconomicPreviousValues, economicCalendarEvents, getEconomicCalendar } from "@/lib/economicCalendar";

describe("getEconomicCalendar", () => {
  it("returns upcoming events sorted by release time", () => {
    const response = getEconomicCalendar({
      now: new Date("2026-06-11T00:00:00+09:00"),
      limit: 5
    });

    expect(response.events).toHaveLength(5);
    expect(response.events[0].id).toBe("ppi-2026-05");

    const releaseTimes = response.events.map((event) => new Date(event.releaseAt).getTime());
    const sortedReleaseTimes = [...releaseTimes].sort((left, right) => left - right);
    expect(releaseTimes).toEqual(sortedReleaseTimes);
  });

  it("keeps inflation and labor interpretation rules distinct", () => {
    const cpi = economicCalendarEvents.find((event) => event.id === "cpi-2026-06");
    const employment = economicCalendarEvents.find((event) => event.id === "employment-2026-06");

    expect(cpi?.impactDirection).toBe("lower-good");
    expect(cpi?.beginnerRule).toContain("낮");
    expect(cpi?.valueSnapshot.metricLabel).toBe("CPI 전월 대비");
    expect(employment?.impactDirection).toBe("balanced");
    expect(employment?.beginnerRule).toContain("무조건 높으면 좋다");
    expect(employment?.valueSnapshot.metricLabel).toBe("비농업 신규고용");
    expect(employment?.valueSnapshot.unitLabel).toBe("K");
  });

  it("marks recent released events as waiting for value updates when no result is connected", () => {
    const response = getEconomicCalendar({
      now: new Date("2026-06-12T00:00:00+09:00"),
      limit: 3
    });

    expect(response.events[0].id).toBe("ppi-2026-05");
    expect(response.events[0].valueSnapshot.status).toBe("pending-update");
    expect(response.events[0].valueSnapshot.result).toBeNull();
  });

  it("applies previous release values to matching event types", () => {
    const response = getEconomicCalendar({
      now: new Date("2026-06-11T00:00:00+09:00"),
      limit: 2
    });
    const enriched = applyEconomicPreviousValues(response, {
      ppi_mom: {
        value: "1.4%",
        source: "FRED PPIFIS",
        updatedAt: "2026-04-01"
      },
      retail_sales_mom: {
        value: "0.1%",
        source: "FRED RSAFS",
        updatedAt: "2026-04-01"
      }
    });

    expect(enriched.events[0].valueSnapshot.previous).toBe("1.4%");
    expect(enriched.events[0].valueSnapshot.source).toBe("FRED PPIFIS");
    expect(enriched.events[1].valueSnapshot.previous).toBe("0.1%");
  });

  it("applies forecast consensus values to matching event types", () => {
    const response = getEconomicCalendar({
      now: new Date("2026-06-11T00:00:00+09:00"),
      limit: 1
    });
    const enriched = applyEconomicConsensusValues(response, {
      ppi_mom: {
        forecast: {
          value: "0.2%",
          source: "Trading Economics",
          updatedAt: "2026-06-10T12:00:00"
        },
        previous: {
          value: "1.4%",
          source: "Trading Economics",
          updatedAt: "2026-06-10T12:00:00"
        }
      }
    });

    expect(enriched.events[0].valueSnapshot.forecast).toBe("0.2%");
    expect(enriched.events[0].valueSnapshot.previous).toBe("1.4%");
    expect(enriched.events[0].valueSnapshot.source).toBe("Trading Economics");
  });

  it("limits the number of events defensively", () => {
    const response = getEconomicCalendar({
      now: new Date("2026-06-11T00:00:00+09:00"),
      limit: 100
    });

    expect(response.events.length).toBeLessThanOrEqual(30);
  });
});
