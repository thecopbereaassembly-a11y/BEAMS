import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { cleanWhatsAppLink } from "./community.service";

describe("cleanWhatsAppLink", () => {
  it("keeps the invite and strips tracking parameters", () => {
    expect(
      cleanWhatsAppLink(
        "https://chat.whatsapp.com/ApH7VjDP8GAIq9DZTkUAMK?s=cl&p=i&iam=2",
      ),
    ).toBe("https://chat.whatsapp.com/ApH7VjDP8GAIq9DZTkUAMK");
    expect(
      cleanWhatsAppLink(
        "  https://chat.whatsapp.com/ApH7VjDP8GAIq9DZTkUAMK/  ",
      ),
    ).toBe("https://chat.whatsapp.com/ApH7VjDP8GAIq9DZTkUAMK");
  });

  it("refuses anything that isn't a WhatsApp group invite", () => {
    expect(
      cleanWhatsAppLink("http://chat.whatsapp.com/ApH7VjDP8GAIq9DZTkUAMK"),
    ).toBeNull();
    expect(
      cleanWhatsAppLink(
        "https://chat.whatsapp.com.evil.com/ApH7VjDP8GAIq9DZTkUAMK",
      ),
    ).toBeNull();
    expect(
      cleanWhatsAppLink("https://example.com/ApH7VjDP8GAIq9DZTkUAMK"),
    ).toBeNull();
    expect(cleanWhatsAppLink("javascript:alert(1)")).toBeNull();
    expect(cleanWhatsAppLink("not a link")).toBeNull();
  });
});
