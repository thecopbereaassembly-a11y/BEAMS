import { describe, it, expect } from "vitest";
import { cardLink, memberIdFromScan } from "./scan-link";

const ID = "3f2c1a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b";

describe("membership card QR links", () => {
  it("round-trips a member id through the card link", () => {
    expect(
      memberIdFromScan(cardLink("https://beams-olive.vercel.app/", ID)),
    ).toBe(ID);
    expect(memberIdFromScan(cardLink("http://localhost:3100", ID))).toBe(ID);
  });

  it("accepts upper-case ids, trailing slashes and query strings", () => {
    expect(memberIdFromScan(`https://x.app/attend/${ID.toUpperCase()}`)).toBe(
      ID,
    );
    expect(memberIdFromScan(`https://x.app/attend/${ID}/`)).toBe(ID);
    expect(memberIdFromScan(`https://x.app/attend/${ID}?s=1`)).toBe(ID);
  });

  it("rejects anything that isn't a BEAMS card", () => {
    expect(memberIdFromScan("https://chat.whatsapp.com/abc")).toBeNull();
    expect(memberIdFromScan(ID)).toBeNull();
    expect(memberIdFromScan(`https://x.app/attend/${ID}extra`)).toBeNull();
    expect(memberIdFromScan("https://x.app/attend/not-a-uuid")).toBeNull();
  });
});
