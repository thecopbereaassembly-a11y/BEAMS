import { describe, expect, it } from "vitest";
import { grantedPermissionIds, type GrantRow } from "./effective";

const A = "assembly-1";
const row = (
  role_id: string,
  permission_id: string,
  assembly_id: string | null,
  is_granted: boolean,
): GrantRow => ({ role_id, permission_id, assembly_id, is_granted });

describe("grantedPermissionIds", () => {
  it("uses the global default when the assembly hasn't changed it", () => {
    expect(grantedPermissionIds([row("elder", "member.read", null, true)])).toEqual(
      new Set(["member.read"]),
    );
  });

  it("lets an assembly untick a default (the bug this fixes)", () => {
    const rows = [
      row("elder", "finance.read", null, true),
      row("elder", "finance.read", A, false),
    ];
    expect(grantedPermissionIds(rows).has("finance.read")).toBe(false);
  });

  it("lets an assembly tick something the default leaves out", () => {
    const rows = [
      row("usher", "prayer.write", null, false),
      row("usher", "prayer.write", A, true),
    ];
    expect(grantedPermissionIds(rows).has("prayer.write")).toBe(true);
  });

  it("grants a permission if any of the person's roles grants it", () => {
    const rows = [
      row("elder", "counselling.counsel", A, false),
      row("counsellor", "counselling.counsel", null, true),
    ];
    expect(grantedPermissionIds(rows).has("counselling.counsel")).toBe(true);
  });

  it("treats duplicate default rows as granted if any is granted", () => {
    const rows = [
      row("media", "document.read", null, false),
      row("media", "document.read", null, true),
    ];
    expect(grantedPermissionIds(rows).has("document.read")).toBe(true);
  });
});
