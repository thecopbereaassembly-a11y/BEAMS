import { describe, expect, it } from "vitest";
import { asCategory, CATEGORY_LABELS, ministryFormSchema } from "./ministry.schema";

describe("ministry categories", () => {
  it("has only Ministry and Department", () => {
    expect(CATEGORY_LABELS).toEqual({ ministry: "Ministry", department: "Department" });
  });

  it("treats old or missing values as ministries", () => {
    expect(asCategory("department")).toBe("department");
    for (const v of ["movement", "committee", "", null, undefined, "ministry"]) {
      expect(asCategory(v)).toBe("ministry");
    }
  });

  it("saves a department, and an old 'movement' value as a ministry", () => {
    expect(ministryFormSchema.parse({ name: "Berean Theatre", category: "department" }).category).toBe(
      "department",
    );
    expect(ministryFormSchema.parse({ name: "Women's Ministry", category: "movement" }).category).toBe(
      "ministry",
    );
  });
});
