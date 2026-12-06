import type { Member } from "../repositories/member.repository";
import type { MemberImportRow } from "../schemas/member-import.schema";

type MemberIdentity = Pick<
  Member,
  "id" | "member_no" | "primary_phone" | "primary_email"
>;

type ImportIdentity = Pick<
  MemberImportRow,
  "member_no" | "primary_phone" | "primary_email"
>;

type MatchResult =
  | { kind: "none" }
  | { kind: "match"; memberId: string }
  | { kind: "conflict" };

export class MemberImportMatcher {
  private readonly members = new Map<string, MemberIdentity>();
  private readonly byMemberNo = new Map<string, Set<string>>();
  private readonly byPhone = new Map<string, Set<string>>();
  private readonly byEmail = new Map<string, Set<string>>();

  constructor(
    members: MemberIdentity[],
    private readonly normalizePhone: (phone: string | null) => string | undefined,
  ) {
    members.forEach((member) => this.upsert(member));
  }

  match(row: ImportIdentity): MatchResult {
    const matches = new Set<string>();
    this.addMatches(matches, this.byMemberNo, normalize(row.member_no));
    this.addMatches(matches, this.byPhone, this.normalizePhone(row.primary_phone ?? null));
    this.addMatches(matches, this.byEmail, normalize(row.primary_email));

    if (matches.size > 1) return { kind: "conflict" };
    const memberId = matches.values().next().value;
    return memberId ? { kind: "match", memberId } : { kind: "none" };
  }

  upsert(member: MemberIdentity): void {
    const previous = this.members.get(member.id);
    if (previous) this.removeFromIndexes(previous);
    this.members.set(member.id, member);
    this.addToIndexes(member);
  }

  private addMatches(
    matches: Set<string>,
    index: Map<string, Set<string>>,
    key: string | undefined,
  ) {
    if (!key) return;
    for (const id of index.get(key) ?? []) matches.add(id);
  }

  private addToIndexes(member: MemberIdentity) {
    this.addToIndex(this.byMemberNo, normalize(member.member_no), member.id);
    this.addToIndex(
      this.byPhone,
      this.normalizePhone(member.primary_phone),
      member.id,
    );
    this.addToIndex(this.byEmail, normalize(member.primary_email), member.id);
  }

  private removeFromIndexes(member: MemberIdentity) {
    this.removeFromIndex(this.byMemberNo, normalize(member.member_no), member.id);
    this.removeFromIndex(
      this.byPhone,
      this.normalizePhone(member.primary_phone),
      member.id,
    );
    this.removeFromIndex(this.byEmail, normalize(member.primary_email), member.id);
  }

  private addToIndex(
    index: Map<string, Set<string>>,
    key: string | undefined,
    id: string,
  ) {
    if (!key) return;
    const ids = index.get(key) ?? new Set<string>();
    ids.add(id);
    index.set(key, ids);
  }

  private removeFromIndex(
    index: Map<string, Set<string>>,
    key: string | undefined,
    id: string,
  ) {
    if (!key) return;
    const ids = index.get(key);
    ids?.delete(id);
    if (ids?.size === 0) index.delete(key);
  }
}

function normalize(value: string | null | undefined): string | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized || undefined;
}
