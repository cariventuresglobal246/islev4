import { describe, expect, it } from "vitest";
import { filterActivities } from "./activityQueryEngine.js";

const activities = [
  { id: 1, category: "Beach", meeting_point_address: "Holetown, St James", base_price: 80, min_age: 12 },
  { id: 2, category: "Food", meeting_point_address: "Oistins, Christ Church", base_price: 25, min_age: 4 },
  { id: 3, category: "Beach", meeting_point_address: "Bridgetown, St Michael", base_price: 120, min_age: 6 },
  { id: 4, category: "Culture", meeting_point_address: "Speightstown, St Peter", base_price: 40, min_age: 8 },
  { id: 5, category: "Food", meeting_point_address: "Bridgetown, St Michael", base_price: 60, min_age: 0 },
  { id: 6, category: "Adventure", meeting_point_address: "Bathsheba, St Joseph", base_price: 200, min_age: 16 },
];

describe("filterActivities", () => {
  it("filters activities by parish", () => {
    expect(filterActivities(activities, { parish: "st michael" }).map((item) => item.id)).toEqual([3, 5]);
  });

  it("filters activities by category", () => {
    expect(filterActivities(activities, { category: "food" }).map((item) => item.id)).toEqual([2, 5]);
  });

  it("sorts cheapest activities first", () => {
    expect(filterActivities(activities, { intent: "CHEAPEST" }).map((item) => item.id)).toEqual([2, 4, 5, 1, 3]);
  });

  it("sorts luxury activities by highest price", () => {
    expect(filterActivities(activities, { intent: "LUXURY" }).map((item) => item.id)).toEqual([6, 3, 1, 5, 4]);
  });

  it("keeps family activities with a minimum age of six or less", () => {
    expect(filterActivities(activities, { intent: "FAMILY" }).map((item) => item.id)).toEqual([2, 3, 5]);
  });

  it("returns no more than five results without mutating the source array", () => {
    const originalOrder = activities.map((item) => item.id);
    expect(filterActivities(activities)).toHaveLength(5);
    expect(activities.map((item) => item.id)).toEqual(originalOrder);
  });
});
