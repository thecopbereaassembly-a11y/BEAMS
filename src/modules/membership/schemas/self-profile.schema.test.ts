import { describe, it, expect } from "vitest";
import {
  isProfileComplete,
  missingProfileFields,
  selfProfileSchema,
} from "./self-profile.schema";

const valid = {
  first_name: "Amma",
  last_name: "Addu",
  gender: "female",
  date_of_birth: "1990-05-14",
  marital_status: "married",
  primary_phone: "024 412 3456",
  residential_address: "Dansoman, near the Sahara junction",
  gps_address: "",
  wedding_anniversary: "",
};

describe("selfProfileSchema", () => {
  it("accepts a complete profile and reads unticked checkboxes as false", () => {
    const r = selfProfileSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.is_water_baptized).toBe(false);
      expect(r.data.gps_address).toBeUndefined();
    }
  });

  it("reads a ticked checkbox ('on') as true", () => {
    const r = selfProfileSchema.safeParse({
      ...valid,
      is_water_baptized: "on",
    });
    expect(r.success && r.data.is_water_baptized).toBe(true);
  });

  it("requires every church-required field", () => {
    const r = selfProfileSchema.safeParse({
      first_name: "Amma",
      last_name: "Addu",
      gender: "",
      date_of_birth: "",
      marital_status: "",
      primary_phone: "",
      residential_address: "",
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const errs = r.error.flatten().fieldErrors;
      for (const k of [
        "gender",
        "date_of_birth",
        "marital_status",
        "primary_phone",
        "residential_address",
      ]) {
        expect(errs[k as keyof typeof errs], k).toBeDefined();
      }
    }
  });

  it("rejects future birth dates, bad phones and bad GPS codes", () => {
    expect(
      selfProfileSchema.safeParse({ ...valid, date_of_birth: "2999-01-01" })
        .success,
    ).toBe(false);
    expect(
      selfProfileSchema.safeParse({ ...valid, primary_phone: "12345" }).success,
    ).toBe(false);
    expect(
      selfProfileSchema.safeParse({ ...valid, gps_address: "nowhere" }).success,
    ).toBe(false);
  });

  it("does not accept church-controlled fields", () => {
    const r = selfProfileSchema.safeParse({
      ...valid,
      current_status: "deceased",
      member_no: "X1",
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect("current_status" in r.data).toBe(false);
      expect("member_no" in r.data).toBe(false);
    }
  });
});

describe("profile completeness", () => {
  it("lists exactly what is missing", () => {
    expect(
      missingProfileFields({
        gender: "female",
        date_of_birth: null,
        marital_status: "",
        primary_phone: "+233244123456",
        residential_address: "Dansoman",
      }),
    ).toEqual(["date_of_birth", "marital_status"]);
  });

  it("is complete only when every required field is filled", () => {
    expect(
      isProfileComplete({
        gender: "male",
        date_of_birth: "1990-01-01",
        marital_status: "single",
        primary_phone: "+233244123456",
        residential_address: "Accra",
      }),
    ).toBe(true);
    expect(isProfileComplete({})).toBe(false);
  });
});
