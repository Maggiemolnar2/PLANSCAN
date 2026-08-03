import { describe, it, expect } from "vitest";
import { needsReview } from "./extraction";
import type { PlanField } from "./types";

function field(confidence: PlanField["confidence"]): PlanField {
  return {
    label: "Test Field",
    salesforceField: "test_field_c",
    category: "Vesting",
    value: "some value",
    confidence,
  };
}

describe("needsReview", () => {
  it("returns false when no field is low confidence", () => {
    expect(needsReview([field("high"), field("medium")])).toBe(false);
  });

  it("returns true when any field is low confidence", () => {
    expect(needsReview([field("high"), field("low"), field("medium")])).toBe(true);
  });

  it("returns false for an empty field list (empty state)", () => {
    expect(needsReview([])).toBe(false);
  });
});
