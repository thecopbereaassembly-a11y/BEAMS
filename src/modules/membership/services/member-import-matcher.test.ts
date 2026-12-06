import { describe, expect, it } from "vitest";
import { MemberImportMatcher } from "./member-import-matcher";
import { normalizeGhanaPhone } from "./membership.service";

const normalizePhone = (phone: string | null) =>
  normalizeGhanaPhone(phone ?? undefined);

describe("MemberImportMatcher", () => {
  it("matches case-insensitive emails and normalized phone values to one member", () => {
    const matcher = new MemberImportMatcher(
      [
        {
          id: "member-1",
          member_no: "BEA-001",
          primary_phone: "+233 24 412 3456",
          primary_email: "ama@example.com",
        },
      ],
      normalizePhone,
    );

    expect(
      matcher.match({
        member_no: "bea-001",
        primary_phone: "024 412 3456",
        primary_email: "AMA@example.com",
      }),
    ).toEqual({ kind: "match", memberId: "member-1" });
  });

  it("rejects identifiers that point to different members", () => {
    const matcher = new MemberImportMatcher(
      [
        {
          id: "member-1",
          member_no: null,
          primary_phone: null,
          primary_email: "ama@example.com",
        },
        {
          id: "member-2",
          member_no: null,
          primary_phone: "024 412 3456",
          primary_email: null,
        },
      ],
      normalizePhone,
    );

    expect(
      matcher.match({
        primary_email: "ama@example.com",
        primary_phone: "0244123456",
      }),
    ).toEqual({ kind: "conflict" });
  });

  it("updates its indexes when a member's imported identifiers change", () => {
    const matcher = new MemberImportMatcher(
      [
        {
          id: "member-1",
          member_no: "BEA-001",
          primary_phone: null,
          primary_email: "old@example.com",
        },
      ],
      normalizePhone,
    );

    matcher.upsert({
      id: "member-1",
      member_no: "BEA-001",
      primary_phone: null,
      primary_email: "new@example.com",
    });

    expect(matcher.match({ primary_email: "old@example.com" })).toEqual({
      kind: "none",
    });
    expect(matcher.match({ primary_email: "new@example.com" })).toEqual({
      kind: "match",
      memberId: "member-1",
    });
  });
});
