import { signaturesMatch, signValue } from "./crypto.js";

export interface SessionClaims {
  readonly userId: string;
  readonly version: number;
  readonly expiresAt: number;
}

export function createSessionToken(claims: SessionClaims, secret: string): string {
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  return `${payload}.${signValue(payload, secret)}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  now = Date.now()
): SessionClaims | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra || !signaturesMatch(signValue(payload, secret), signature)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      readonly userId?: unknown;
      readonly version?: unknown;
      readonly expiresAt?: unknown;
    };
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.version !== "number" ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= now
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      version: parsed.version,
      expiresAt: parsed.expiresAt
    };
  } catch {
    return null;
  }
}
