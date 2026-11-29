import { describe, it, expect } from "vitest";
import {
  filterRequestedRoles,
  planMemberLink,
  signUpSchema,
} from "./sign-up.schema";

const valid = {
  full_name: "Ama Mensah",
  email: "Ama@Example.com",
  phone: "",
  password: "longenough",
  confirmPassword: "longenough",
  role_keys: [],
};

describe("signUpSchema", () => {
  it("accepts a valid sign-up and normalizes the email", () => {
    const r = signUpSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("ama@example.com");
      expect(r.data.phone).toBeUndefined();
    }
  });

  it("rejects mismatched passwords", () => {
    const r = signUpSchema.safeParse({ ...valid, confirmPassword: "different1" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.flatten().fieldErrors.confirmPassword).toBeDefined();
  });

  it("rejects short passwords and junk phone numbers", () => {
    expect(signUpSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, phone: "call me" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, phone: "024 123 4567" }).success).toBe(true);
  });
});

describe("filterRequestedRoles", () => {
  const available = ["member", "elder", "secretary", "super_admin", "auditor", "reviewer"];

  it("keeps ordinary church roles", () => {
    expect(filterRequestedRoles(["elder", "secretary"], available)).toEqual(["elder", "secretary"]);
  });

  it("drops admin-only roles, member, unknown keys, duplicates and non-strings", () => {
    expect(
      filterRequestedRoles(
        ["super_admin", "auditor", "reviewer", "member", "made_up", "elder", "elder", 42],
        available,
      ),
    ).toEqual(["elder"]);
  });

  it("treats anything that is not an array as no request", () => {
    expect(filterRequestedRoles("elder", available)).toEqual([]);
    expect(filterRequestedRoles(undefined, available)).toEqual([]);
  });
});

describe("planMemberLink", () => {
  it("links to an unclaimed member with the same verified email", () => {
    expect(
      planMemberLink({ emailMatch: { id: "m1", linkedToOtherLogin: false }, phoneMatchId: null }),
    ).toEqual({ kind: "link", memberId: "m1" });
  });

  it("never links to a record another login already owns", () => {
    expect(
      planMemberLink({ emailMatch: { id: "m1", linkedToOtherLogin: true }, phoneMatchId: null }),
    ).toEqual({ kind: "create", possibleDuplicateOf: "m1" });
  });

  it("never links on phone alone — only flags a possible duplicate", () => {
    expect(planMemberLink({ emailMatch: null, phoneMatchId: "m2" })).toEqual({
      kind: "create",
      possibleDuplicateOf: "m2",
    });
  });

  it("creates a clean record when nothing matches", () => {
    expect(planMemberLink({ emailMatch: null, phoneMatchId: null })).toEqual({
      kind: "create",
      possibleDuplicateOf: null,
    });
  });
});
