import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  finalStatus,
  giveSchema,
  toContributionChannel,
} from "./giving.schema";
import {
  isGivingEnabled,
  isTestMode,
  isValidWebhookSignature,
  toPesewas,
} from "./paystack";

const TYPE = "3f2c1a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b";

describe("giveSchema", () => {
  it("accepts normal gifts, including pesewas", () => {
    expect(
      giveSchema.safeParse({ contribution_type_id: TYPE, amount: "50" })
        .success,
    ).toBe(true);
    expect(
      giveSchema.safeParse({ contribution_type_id: TYPE, amount: "12.50" })
        .success,
    ).toBe(true);
  });

  it("accepts amounts that floating-point maths would get wrong", () => {
    for (const amount of ["1.15", "4.35", "1.01", "19.99"]) {
      const r = giveSchema.safeParse({ contribution_type_id: TYPE, amount });
      expect(r.success, amount).toBe(true);
      if (r.success) expect(toPesewas(r.data.amount)).toBe(Math.round(Number(amount) * 100));
    }
  });

  it("rejects empty, tiny, huge, over-precise and non-numeric amounts", () => {
    for (const amount of ["", "0", "0.5", "50001", "10.555", "abc", "-5"]) {
      expect(
        giveSchema.safeParse({ contribution_type_id: TYPE, amount }).success,
        amount,
      ).toBe(false);
    }
  });

  it("requires a giving type", () => {
    expect(
      giveSchema.safeParse({ contribution_type_id: "", amount: "50" }).success,
    ).toBe(false);
  });
});

describe("Paystack helpers", () => {
  const saved = process.env.PAYSTACK_SECRET_KEY;
  beforeEach(() => {
    process.env.PAYSTACK_SECRET_KEY = "sk_test_abc123";
  });
  afterEach(() => {
    process.env.PAYSTACK_SECRET_KEY = saved;
  });

  it("converts cedis to pesewas exactly", () => {
    expect(toPesewas(50)).toBe(5000);
    expect(toPesewas(12.5)).toBe(1250);
    expect(toPesewas(0.1 + 0.2)).toBe(30);
  });

  it("knows when giving is on and whether it's test mode", () => {
    expect(isGivingEnabled()).toBe(true);
    expect(isTestMode()).toBe(true);
    process.env.PAYSTACK_SECRET_KEY = "";
    expect(isGivingEnabled()).toBe(false);
  });

  it("accepts only correctly signed webhooks", () => {
    const body = JSON.stringify({
      event: "charge.success",
      data: { reference: "BEAMS-X" },
    });
    const good = createHmac("sha512", "sk_test_abc123")
      .update(body)
      .digest("hex");
    expect(isValidWebhookSignature(body, good)).toBe(true);
    expect(isValidWebhookSignature(body + " ", good)).toBe(false);
    expect(isValidWebhookSignature(body, "0".repeat(128))).toBe(false);
    expect(isValidWebhookSignature(body, null)).toBe(false);
  });
});

describe("status and channel mapping", () => {
  it("maps Paystack statuses to what we record", () => {
    expect(finalStatus("success")).toBe("success");
    expect(finalStatus("failed")).toBe("failed");
    expect(finalStatus("reversed")).toBe("failed");
    expect(finalStatus("abandoned")).toBe("abandoned");
    expect(finalStatus("ongoing")).toBeNull();
  });

  it("maps payment channels to contribution channels", () => {
    expect(toContributionChannel("mobile_money")).toBe("momo");
    expect(toContributionChannel("card")).toBe("card");
    expect(toContributionChannel("bank_transfer")).toBe("bank");
    expect(toContributionChannel(null)).toBe("other");
  });
});
