import { describe, expect, it } from "vitest";
import {
  calculateApplianceContribution, calculateBillDelta, calculateCashFlow,
  calculateGroceryItemTotal, calculateSavingsGoalProgress,
  inferBillType, inferContributionType,
} from "./billsCalculations.js";

describe("Bills Agent bill classification", () => {
  it.each([
    [{ name: "Barbados Water Authority" }, "water"],
    [{ name: "Electric light bill" }, "electricity"],
    [{ type: "gas" }, "gas"],
    [{ name: "Weekly grocery" }, "grocery"],
    [{ name: "Mobile phone" }, "other"],
  ])("classifies %#", (bill, expected) => expect(inferBillType(bill)).toBe(expected));

  it("defaults unknown appliance contributions to electricity", () => {
    expect(inferContributionType({ name: "Phone charger" })).toBe("electricity");
  });
});

describe("Bills Agent cash flow", () => {
  it("calculates outgoings, savings, budget and bill ratio", () => {
    expect(calculateCashFlow({ income: 5000, bills: 1800, otherExpenses: 700, budgetLimit: 3000 })).toEqual({
      monthlyIncome: 5000, monthlyBills: 1800, additionalExpenses: 700,
      totalOutgoings: 2500, calculatedSavings: 2500, budgetRemaining: 500,
      billIncomeRatio: 0.36, suggestedTransfer: 500,
    });
  });

  it("never recommends transferring negative savings", () => {
    expect(calculateCashFlow({ income: 1000, bills: 1200 }).suggestedTransfer).toBe(0);
  });

  it("handles missing income without dividing by zero", () => {
    expect(calculateCashFlow({ bills: 200 }).billIncomeRatio).toBeNull();
  });
});

describe("utility bill comparisons", () => {
  it("calculates increases and decreases", () => {
    expect(calculateBillDelta(150, 120)).toBe(30);
    expect(calculateBillDelta(90, 120)).toBe(-30);
  });

  it("returns null for invalid values", () => expect(calculateBillDelta("unknown", 120)).toBeNull());
});

describe("appliance contribution estimates", () => {
  it("estimates electricity consumption and bill contribution", () => {
    const result = calculateApplianceContribution({ watts: 1000, quantity: 1, usersCount: 1, hoursPerDay: 2, daysPerWeek: 7, unitRate: 0.5, currentBill: 100 }, "electricity");
    expect(result.dailyUsage).toBe(2);
    expect(result.monthlyUsage).toBeCloseTo(60.875);
    expect(result.monthlyCost).toBeCloseTo(30.4375);
    expect(result.contribution).toBeCloseTo(30.4375);
  });

  it("estimates water consumption and converts litres to cubic metres for cost", () => {
    const result = calculateApplianceContribution({ flowRate: 8, minutesPerUse: 10, usesPerDay: 1, quantity: 1, usersCount: 2, daysPerWeek: 7, unitRate: 4, currentBill: 100 }, "water");
    expect(result.dailyUsage).toBe(160);
    expect(result.usageUnit).toBe("L");
    expect(result.monthlyCost).toBeCloseTo(19.48);
  });

  it("estimates gas consumption", () => {
    const result = calculateApplianceContribution({ gasRate: 0.25, hoursPerDay: 2, quantity: 1, usersCount: 1, daysPerWeek: 7, unitRate: 10 }, "gas");
    expect(result.dailyUsage).toBe(0.5);
    expect(result.monthlyCost).toBeCloseTo(152.1875);
    expect(result.usageUnit).toBe("kg");
  });

  it("clamps unsafe negative inputs to zero", () => {
    expect(calculateApplianceContribution({ watts: -1000, quantity: -1, hoursPerDay: -2, daysPerWeek: 12, unitRate: -1 }, "electricity").monthlyCost).toBe(0);
  });
});

describe("grocery and savings calculations", () => {
  it("calculates a grocery line-item total", () => {
    expect(calculateGroceryItemTotal({ quantity: 3, unitPrice: 8.95 })).toBeCloseTo(26.85);
  });

  it("does not allow negative grocery totals", () => {
    expect(calculateGroceryItemTotal({ quantity: -2, unitPrice: 8 })).toBe(0);
  });

  it("calculates and caps savings-goal progress", () => {
    expect(calculateSavingsGoalProgress(250, 1000)).toBe(25);
    expect(calculateSavingsGoalProgress(1200, 1000)).toBe(100);
    expect(calculateSavingsGoalProgress(100, 0)).toBe(0);
  });
});
