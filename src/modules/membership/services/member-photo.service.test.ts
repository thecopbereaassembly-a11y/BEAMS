import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { sniffImage } from "./member-photo.service";

const bytes = (...b: number[]) => new Uint8Array(b);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

describe("sniffImage", () => {
  it("recognises JPEG, PNG and WebP by their real first bytes", () => {
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpg");
    expect(
      sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)),
    ).toBe("png");
    expect(
      sniffImage(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"))),
    ).toBe("webp");
  });

  it("rejects anything else, whatever the file claims to be", () => {
    expect(sniffImage(bytes(...ascii("<svg xmlns=")))).toBeNull();
    expect(sniffImage(bytes(...ascii("%PDF-1.7")))).toBeNull();
    expect(sniffImage(bytes())).toBeNull();
  });
});
