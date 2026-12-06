import { describe, expect, it } from "vitest";
import { detectCategory } from "./detectCategory.js";
import { detectParish } from "./detectParish.js";
import { detectTourismIntent } from "./detectTourismIntent.js";

describe("tourism prompt detection", () => {
  it.each([
    ["I want to go hiking", "adventure"],
    ["Find a beach where I can swim", "beach"],
    ["Where can we eat seafood?", "food"],
    ["Show me a museum about history", "culture"],
    ["I want a club and nightlife", "nightlife"],
  ])("detects the category in %s", (prompt, expected) => {
    expect(detectCategory(prompt)).toBe(expected);
  });

  it("returns null when no category matches", () => {
    expect(detectCategory("Tell me about tomorrow")).toBeNull();
  });

  it.each([
    ["Activities in St Michael", "st michael"],
    ["Take me to Christ Church", "christ church"],
    ["What is available in St Joseph?", "st joseph"],
  ])("detects a Barbados parish in %s", (prompt, expected) => {
    expect(detectParish(prompt)).toBe(expected);
  });

  it("returns null for an unknown parish", () => {
    expect(detectParish("Activities in Kingston")).toBeNull();
  });

  it.each([
    ["What are the cheapest activities?", "CHEAPEST"],
    ["Show me a premium VIP experience", "LUXURY"],
    ["I need something family friendly", "FAMILY"],
    ["Where is the museum?", "LOCATION"],
    ["How much does the tour cost?", "PRICE"],
    ["Hello Isle", "GENERAL"],
  ])("detects the intent in %s", (prompt, expected) => {
    expect(detectTourismIntent(prompt)).toBe(expected);
  });
});
