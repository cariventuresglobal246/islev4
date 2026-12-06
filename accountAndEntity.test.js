import { describe, expect, it } from "vitest";
import { isEntityAccount, isUserAccount, normalizeAuthAccountType } from "./authAccountType.js";
import { getEntityTypeLabel } from "./entityAuthConfig.js";

describe("account type helpers", () => {
  it("normalizes account type from user metadata", () => {
    expect(normalizeAuthAccountType({ user_metadata: { account_type: " Entity " } })).toBe("entity");
  });

  it("falls back to application metadata", () => {
    expect(normalizeAuthAccountType({ app_metadata: { account_type: "USER" } })).toBe("user");
  });

  it("returns null for missing account metadata", () => {
    expect(normalizeAuthAccountType({})).toBeNull();
  });

  it("identifies entity and consumer accounts", () => {
    expect(isEntityAccount({ user_metadata: { account_type: "entity" } })).toBe(true);
    expect(isUserAccount({ user_metadata: { account_type: "user" } })).toBe(true);
    expect(isUserAccount({ user_metadata: { account_type: "entity" } })).toBe(false);
  });
});

describe("entity labels", () => {
  it.each([
    ["accommodation", "Accommodation Provider"],
    ["activities", "Activities Provider"],
    ["government", "Government Body"],
  ])("labels %s accounts", (value, expected) => {
    expect(getEntityTypeLabel(value)).toBe(expected);
  });

  it("uses a safe fallback for unknown entity types", () => {
    expect(getEntityTypeLabel("unknown")).toBe("Entity");
  });
});
