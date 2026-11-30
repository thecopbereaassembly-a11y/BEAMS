import { describe, expect, it } from "vitest";
import {
  anonymousLabel,
  counsellorProfileSchema,
  isUnread,
  MAX_MESSAGE_CHARS,
  messageBodySchema,
  startConversationSchema,
} from "./counselling.schema";

const PROFILE = "3f2c1a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b";

describe("startConversationSchema", () => {
  const base = {
    counsellor_profile_id: PROFILE,
    identity: "anonymous",
    share_phone: false,
    topic: "",
    message: "I'd like to talk about something.",
  };

  it("accepts an anonymous conversation", () => {
    const r = startConversationSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.topic).toBeNull();
  });

  it("never shares a phone number on an anonymous conversation", () => {
    const r = startConversationSchema.safeParse({ ...base, share_phone: true });
    expect(r.success && r.data.share_phone).toBe(false);
  });

  it("keeps the phone choice when the member shows their name", () => {
    const r = startConversationSchema.safeParse({ ...base, identity: "named", share_phone: true });
    expect(r.success && r.data.share_phone).toBe(true);
  });

  it("only keeps topics from the expertise list", () => {
    const good = startConversationSchema.safeParse({ ...base, topic: "Grief & loss" });
    expect(good.success && good.data.topic).toBe("Grief & loss");
    const odd = startConversationSchema.safeParse({ ...base, topic: "<script>" });
    expect(odd.success && odd.data.topic).toBeNull();
  });

  it("requires a counsellor, a choice of identity and a message", () => {
    expect(startConversationSchema.safeParse({ ...base, counsellor_profile_id: "x" }).success).toBe(false);
    expect(startConversationSchema.safeParse({ ...base, identity: "" }).success).toBe(false);
    expect(startConversationSchema.safeParse({ ...base, message: "   " }).success).toBe(false);
  });
});

describe("messageBodySchema", () => {
  it("trims and normalises line endings", () => {
    expect(messageBodySchema.parse("  hello\r\nthere  ")).toBe("hello\nthere");
  });
  it("rejects empty and over-long messages", () => {
    expect(messageBodySchema.safeParse("").success).toBe(false);
    expect(messageBodySchema.safeParse("a".repeat(MAX_MESSAGE_CHARS + 1)).success).toBe(false);
    expect(messageBodySchema.safeParse("a".repeat(MAX_MESSAGE_CHARS)).success).toBe(true);
  });
});

describe("counsellorProfileSchema", () => {
  const base = {
    display_name: "Elder Kwame Mensah",
    title: "",
    expertise: ["Marriage & relationships"],
    bio: "",
    availability: "",
    is_accepting: true,
    is_listed: true,
  };

  it("turns blank optional fields into nulls", () => {
    const r = counsellorProfileSchema.parse(base);
    expect(r.title).toBeNull();
    expect(r.bio).toBeNull();
  });

  it("drops unknown or repeated expertise and needs at least one", () => {
    const r = counsellorProfileSchema.parse({
      ...base,
      expertise: ["Grief & loss", "Grief & loss", "Made up"],
    });
    expect(r.expertise).toEqual(["Grief & loss"]);
    expect(counsellorProfileSchema.safeParse({ ...base, expertise: ["Made up"] }).success).toBe(false);
  });
});

describe("anonymousLabel", () => {
  it("gives a short, readable code without look-alike characters", () => {
    const label = anonymousLabel(new Uint8Array([0, 30, 31, 255]));
    expect(label).toMatch(/^Anonymous · [A-HJ-KM-NP-Z2-9]{4}$/);
  });
});

describe("isUnread", () => {
  const at = "2026-11-30T10:00:00.000Z";
  const later = "2026-11-30T10:05:00.000Z";
  const conv = (over: Partial<Parameters<typeof isUnread>[0]>) => ({
    last_sender: "counsellor",
    last_message_at: later,
    requester_read_at: at,
    counsellor_read_at: later,
    ...over,
  });

  it("flags a reply the member hasn't read", () => {
    expect(isUnread(conv({}), "member")).toBe(true);
    expect(isUnread(conv({ requester_read_at: null }), "member")).toBe(true);
  });

  it("never flags your own last message", () => {
    expect(isUnread(conv({}), "counsellor")).toBe(false);
  });

  it("clears once read", () => {
    expect(isUnread(conv({ requester_read_at: later }), "member")).toBe(false);
  });
});
