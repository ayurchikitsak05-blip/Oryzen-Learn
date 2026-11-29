export type PasswordAuthFailure = {
  error: string;
  code?: "password_mismatch" | "password_replace_disabled" | "rate_limited";
  status: 401 | 403 | 409 | 429 | 503;
};

/**
 * Supabase's "too many tries" errors ("email rate limit exceeded", "Request rate limit reached",
 * "For security purposes, you can only request this after 42 seconds") turned into plain words
 * (owner, 29 Nov 2026). Returns null when the message is something else.
 */
export function describeRateLimit(rawMessage: string, kind: "sign_up" | "sign_in" | "email" = "sign_in"): string | null {
  const raw = rawMessage ?? "";
  if (!/rate limit|too many requests|over_(email_send|request)_rate_limit|only request this after|security purposes/i.test(raw)) {
    return null;
  }
  const seconds = Number(/after (\d+) seconds?/i.exec(raw)?.[1] ?? NaN);
  const wait = Number.isFinite(seconds)
    ? seconds <= 60
      ? "about a minute"
      : `about ${Math.ceil(seconds / 60)} minutes`
    : "a few minutes";
  if (kind === "email") {
    return `We've sent several emails to this address in a short time. Please wait ${wait}, then try again, and check Spam for an email that may already have arrived.`;
  }
  if (kind === "sign_up") {
    return `Too many accounts were started from here in a short time, so sign-up is paused for a moment. Please wait ${wait}, then try again. Your details are not lost.`;
  }
  return `Too many tries in a short time. Please wait ${wait}, then try again.`;
}

export function describePasswordAuthFailure(input: {
  rawMessage: string;
  networkMessage?: string | null;
  alreadyRegistered: boolean;
  createdWithoutSession: boolean;
  action?: "sign_up" | "sign_in";
}): PasswordAuthFailure {
  if (input.networkMessage) {
    return { error: input.networkMessage, status: 503 };
  }

  const raw = input.rawMessage;
  const rateLimited = describeRateLimit(raw, input.action ?? "sign_in");
  if (rateLimited) {
    return { error: rateLimited, code: "rate_limited", status: 429 };
  }
  const invalidPassword = /invalid login|invalid credentials/i.test(raw);
  const notConfirmed =
    /email not confirmed/i.test(raw) || input.createdWithoutSession;

  if (notConfirmed) {
    return {
      error:
        "Your account is made, but this email needs confirming first. Open the confirmation email from Oryzen (check Spam too), or use “Email me a sign-in link instead” below.",
      code: "password_mismatch",
      status: 401,
    };
  }

  if (input.alreadyRegistered && invalidPassword) {
    return {
      error:
        "This email already has an account, and that password does not match. Request an email sign-in link to prove you own the account. Passwords cannot be replaced from this page.",
      code: "password_mismatch",
      status: 409,
    };
  }

  if (invalidPassword) {
    return {
      error:
        "That email and password did not match. Use the password you created on this site, request an email sign-in link, or create an account if you have not signed up here yet.",
      status: 401,
    };
  }

  return { error: raw || "Unable to sign in.", status: 401 };
}
