import { describe, expect, it } from "vitest";
import { describePasswordAuthFailure, describeRateLimit } from "../password-auth-errors";

describe("describePasswordAuthFailure", () => {
  it("does not claim an account exists for a plain invalid sign-in", () => {
    const result = describePasswordAuthFailure({
      rawMessage: "Invalid login credentials",
      alreadyRegistered: false,
      createdWithoutSession: false,
    });
    expect(result.status).toBe(401);
    expect(result.code).toBeUndefined();
    expect(result.error).toMatch(/did not match/i);
    expect(result.error).not.toMatch(/already has an account/i);
    expect(result.error).not.toMatch(/save the password/i);
  });

  it("points mismatched existing accounts to verified email recovery, not password replace", () => {
    const result = describePasswordAuthFailure({
      rawMessage: "Invalid login credentials",
      alreadyRegistered: true,
      createdWithoutSession: false,
    });
    expect(result.status).toBe(409);
    expect(result.code).toBe("password_mismatch");
    expect(result.error).toMatch(/already has an account/i);
    expect(result.error).toMatch(/sign-in link/i);
    expect(result.error).toMatch(/cannot be replaced/i);
    expect(result.error).not.toMatch(/save the password/i);
  });

  it("explains an unconfirmed Preview signup without offering password replace", () => {
    const result = describePasswordAuthFailure({
      rawMessage: "",
      alreadyRegistered: false,
      createdWithoutSession: true,
    });
    expect(result.code).toBe("password_mismatch");
    expect(result.error).toMatch(/needs confirming/i);
    expect(result.error).toMatch(/sign-in link/i);
    expect(result.error).not.toMatch(/save the password/i);
  });

  it("turns Supabase's too-many-tries errors into plain words", () => {
    const signUp = describePasswordAuthFailure({
      rawMessage: "email rate limit exceeded",
      alreadyRegistered: false,
      createdWithoutSession: false,
      action: "sign_up",
    });
    expect(signUp).toMatchObject({ status: 429, code: "rate_limited" });
    expect(signUp.error).toMatch(/sign-up is paused/i);
    expect(signUp.error).not.toMatch(/rate limit/i);

    expect(describeRateLimit("For security purposes, you can only request this after 42 seconds.", "email")).toMatch(/about a minute/);
    expect(describeRateLimit("Request rate limit reached")).toMatch(/Too many tries.*a few minutes/);
    expect(describeRateLimit("over_email_send_rate_limit: after 300 seconds", "email")).toMatch(/about 5 minutes/);
    expect(describeRateLimit("Invalid login credentials")).toBeNull();
  });
});
