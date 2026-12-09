import { describe, expect, it } from "vitest";
import { aiTestingUnlimited, allowanceStatus, canSpendHelp, monthlyCapInr, MONTHLY_AI_CAP_INR } from "../daily-allowance";
import { helpsLeftText } from "@/components/ai/AiHelpsLeft";

describe("AI helps while testing on Preview", () => {
  it("is unlimited only on the Preview site", () => {
    expect(aiTestingUnlimited("preview")).toBe(true);
    expect(aiTestingUnlimited("production")).toBe(false);
    expect(aiTestingUnlimited(undefined)).toBe(false);
  });

  it("lets a Free student keep going after 5 helps on Preview", () => {
    const status = allowanceStatus("free", 50, true);
    expect(canSpendHelp(status, "explain")).toBe(true);
    expect(helpsLeftText(status)).toBe("Testing site: AI helps are unlimited");
    expect(monthlyCapInr("free", true)).toBeGreaterThan(MONTHLY_AI_CAP_INR.free);
  });

  it("keeps 5 a day for Free and the normal monthly cap on Production", () => {
    const status = allowanceStatus("free", 5, false);
    expect(status.limit).toBe(5);
    expect(canSpendHelp(status, "explain")).toBe(false);
    expect(status.testing).toBeUndefined();
    expect(monthlyCapInr("free", false)).toBe(MONTHLY_AI_CAP_INR.free);
    expect(allowanceStatus("pro", 0, false).limit).toBe(40);
  });
});
