import path from "node:path";

export type AuthConfig =
  | {
      readonly enabled: false;
    }
  | {
      readonly enabled: true;
      readonly secret: string;
      readonly storePath: string;
      readonly publicOrigin: string;
      readonly rpId: string;
      readonly secureCookie: boolean;
      readonly sessionTtlMs: number;
      readonly ceremonyTtlMs: number;
    };

export function loadAuthConfig(
  environment: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd()
): AuthConfig {
  const mode = environment.OKF_AUTH_MODE?.trim() || "disabled";
  if (mode === "disabled") {
    return { enabled: false };
  }
  if (mode !== "passkey") {
    throw new Error(`Unsupported OKF_AUTH_MODE: ${mode}`);
  }

  const secret = environment.OKF_AUTH_SECRET ?? "";
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("OKF_AUTH_SECRET must contain at least 32 bytes in passkey mode");
  }

  const publicUrlValue = environment.OKF_PUBLIC_URL?.trim();
  if (!publicUrlValue) {
    throw new Error("OKF_PUBLIC_URL is required in passkey mode");
  }

  const publicUrl = new URL(publicUrlValue);
  if (
    publicUrl.pathname !== "/" ||
    publicUrl.search ||
    publicUrl.hash ||
    publicUrl.username ||
    publicUrl.password
  ) {
    throw new Error("OKF_PUBLIC_URL must be an origin without a path, query, or credentials");
  }

  const isLoopback = publicUrl.hostname === "localhost" || publicUrl.hostname === "127.0.0.1";
  if (publicUrl.protocol !== "https:" && !(publicUrl.protocol === "http:" && isLoopback)) {
    throw new Error("OKF_PUBLIC_URL must use HTTPS unless it is a loopback development URL");
  }

  const rpId = environment.OKF_RP_ID?.trim() || publicUrl.hostname;
  if (
    publicUrl.hostname !== rpId &&
    !publicUrl.hostname.endsWith(`.${rpId}`)
  ) {
    throw new Error("OKF_RP_ID must equal the public hostname or be one of its parent domains");
  }

  return {
    enabled: true,
    secret,
    storePath: path.resolve(cwd, environment.OKF_AUTH_STORE?.trim() || ".okf-viewer-auth.json"),
    publicOrigin: publicUrl.origin,
    rpId,
    secureCookie: publicUrl.protocol === "https:",
    sessionTtlMs: parsePositiveDuration(environment.OKF_SESSION_TTL, 7 * 24 * 60 * 60 * 1000),
    ceremonyTtlMs: 5 * 60 * 1000
  };
}

function parsePositiveDuration(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const milliseconds = parseDuration(value);
  if (milliseconds <= 0) {
    throw new Error("OKF_SESSION_TTL must be a positive duration");
  }
  return milliseconds;
}

export function parseDuration(value: string): number {
  const match = /^(\d+)(m|h|d)$/.exec(value.trim());
  if (!match) {
    throw new Error(`Invalid duration "${value}"; expected a value such as 30m, 24h, or 7d`);
  }
  const amount = Number(match[1]);
  const unit = match[2];
  const multiplier = unit === "m" ? 60_000 : unit === "h" ? 3_600_000 : 86_400_000;
  return amount * multiplier;
}
