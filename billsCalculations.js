const numberOrZero = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const inferBillType = (bill = {}) => {
  const safeBill = bill && typeof bill === "object" ? bill : {};
  const value = `${safeBill.type || ""} ${safeBill.name || ""}`.toLowerCase();
  if (value.includes("water")) return "water";
  if (value.includes("electric") || value.includes("light")) return "electricity";
  if (value.includes("gas")) return "gas";
  if (value.includes("grocery")) return "grocery";
  return "other";
};

export const inferContributionType = (bill = {}) => {
  const type = inferBillType(bill);
  return type === "water" || type === "gas" ? type : "electricity";
};

export const calculateBillDelta = (currentAmount, previousAmount) => {
  const current = Number(currentAmount);
  const previous = Number(previousAmount);
  return Number.isFinite(current) && Number.isFinite(previous) ? current - previous : null;
};

export const calculateCashFlow = ({ income = 0, bills = 0, otherExpenses = 0, budgetLimit = null } = {}) => {
  const monthlyIncome = numberOrZero(income);
  const monthlyBills = numberOrZero(bills);
  const additionalExpenses = numberOrZero(otherExpenses);
  const totalOutgoings = monthlyBills + additionalExpenses;
  const calculatedSavings = monthlyIncome - totalOutgoings;
  const parsedBudget = budgetLimit == null || budgetLimit === "" ? null : Number(budgetLimit);
  return {
    monthlyIncome,
    monthlyBills,
    additionalExpenses,
    totalOutgoings,
    calculatedSavings,
    budgetRemaining: Number.isFinite(parsedBudget) ? parsedBudget - totalOutgoings : null,
    billIncomeRatio: monthlyIncome > 0 ? monthlyBills / monthlyIncome : null,
    suggestedTransfer: Math.max(0, Math.min(calculatedSavings, monthlyIncome * 0.1)),
  };
};

export const calculateApplianceContribution = (appliance = {}, contributionType = "electricity") => {
  const quantity = Math.max(0, numberOrZero(appliance.quantity));
  const usersCount = Math.max(1, numberOrZero(appliance.usersCount) || 1);
  const days = Math.min(7, Math.max(0, numberOrZero(appliance.daysPerWeek)));
  const rate = Math.max(0, numberOrZero(appliance.unitRate));
  let dailyUsage = 0;
  let usageUnit = "kWh";

  if (contributionType === "water") {
    dailyUsage = Math.max(0, numberOrZero(appliance.flowRate))
      * Math.max(0, numberOrZero(appliance.minutesPerUse))
      * Math.max(0, numberOrZero(appliance.usesPerDay))
      * quantity * usersCount;
    usageUnit = "L";
  } else if (contributionType === "gas") {
    dailyUsage = Math.max(0, numberOrZero(appliance.gasRate))
      * Math.max(0, numberOrZero(appliance.hoursPerDay))
      * quantity * usersCount;
    usageUnit = "kg";
  } else {
    dailyUsage = (Math.max(0, numberOrZero(appliance.watts)) * quantity * usersCount
      * Math.max(0, numberOrZero(appliance.hoursPerDay))) / 1000;
  }

  const monthlyUsage = dailyUsage * (days / 7) * 30.4375;
  const monthlyCost = contributionType === "water" ? (monthlyUsage / 1000) * rate : monthlyUsage * rate;
  const currentBill = Math.max(0, numberOrZero(appliance.currentBill));
  return {
    dailyUsage, monthlyUsage, usageUnit, monthlyCost,
    dailyKwh: contributionType === "electricity" ? dailyUsage : 0,
    monthlyKwh: contributionType === "electricity" ? monthlyUsage : 0,
    contribution: currentBill > 0 ? (monthlyCost / currentBill) * 100 : 0,
  };
};

export const calculateGroceryItemTotal = ({ quantity = 0, unitPrice = 0 } = {}) =>
  Math.max(0, numberOrZero(quantity)) * Math.max(0, numberOrZero(unitPrice));

export const calculateSavingsGoalProgress = (savedAmount, targetAmount) => {
  const target = numberOrZero(targetAmount);
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, (numberOrZero(savedAmount) / target) * 100));
};
