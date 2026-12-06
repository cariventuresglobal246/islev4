import { describe, expect, it } from "vitest";
import {
  getTourismCountryFlagUrl,
  getTourismCountryKey,
  getTourismCountryMeta,
  normalizeTourismCountryName,
} from "./tourismCountries.js";
import {
  createEmptyTourismOnboardingData,
  hasTourismTripEnded,
  normalizeTourismTripEndDate,
} from "./tourismTripReset.js";

describe("tourism country helpers", () => {
  it("resolves common country aliases", () => {
    expect(normalizeTourismCountryName("st lucia")).toBe("Saint Lucia");
    expect(getTourismCountryKey("Trinidad and Tobago")).toBe("trinidad");
  });

  it("creates metadata for a country not yet in the catalog", () => {
    expect(getTourismCountryMeta("Test Island")).toMatchObject({
      name: "Test Island",
      key: "test_island",
      flagUrl: null,
    });
  });

  it("returns the configured flag URL", () => {
    expect(getTourismCountryFlagUrl("Barbados")).toBe("https://flagcdn.com/w320/bb.png");
  });

  it("uses configured fallbacks for missing countries", () => {
    expect(normalizeTourismCountryName(null, "Grenada")).toBe("Grenada");
    expect(getTourismCountryKey(null, "grenada")).toBe("grenada");
  });
});

describe("trip state helpers", () => {
  it("creates a fresh onboarding state without shared arrays", () => {
    const first = createEmptyTourismOnboardingData();
    const second = createEmptyTourismOnboardingData();
    first.interests.push("food");
    expect(second.interests).toEqual([]);
    expect(second).toMatchObject({ budget: "", wantReminder: false, stayListingId: null });
  });

  it("normalizes valid dates and rejects invalid values", () => {
    expect(normalizeTourismTripEndDate("2026-08-14")).toBe("2026-08-14");
    expect(normalizeTourismTripEndDate("not-a-date")).toBeNull();
    expect(normalizeTourismTripEndDate("")).toBeNull();
  });

  it("treats trips ending today or earlier as ended", () => {
    const now = new Date("2026-08-14T12:00:00-04:00");
    expect(hasTourismTripEnded("2026-08-13", now)).toBe(true);
    expect(hasTourismTripEnded("2026-08-14", now)).toBe(true);
    expect(hasTourismTripEnded("2026-08-15", now)).toBe(false);
  });

  it("does not mark a trip ended when the date is missing", () => {
    expect(hasTourismTripEnded(null, new Date("2026-08-14T12:00:00-04:00"))).toBe(false);
  });
});
