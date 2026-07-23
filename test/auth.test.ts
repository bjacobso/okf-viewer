import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type http from "node:http";

import { afterEach, describe, expect, it, vi } from "vitest";

import { loadAuthConfig, parseDuration } from "../src/auth/config.js";
import { AuthRateLimiter } from "../src/auth/rateLimit.js";
import { CeremonyStore, AuthRequestError, AuthService } from "../src/auth/service.js";
import { createSessionToken, verifySessionToken } from "../src/auth/session.js";
import { AuthStore } from "../src/auth/store.js";
import { isAllowedRepoAssetPath } from "../src/web/repoAssets.js";

const temporaryDirectories: Array<string> = [];

afterEach(() => {
  vi.useRealTimers();
  for (const directory of temporaryDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe("auth configuration", () => {
  it("keeps authentication disabled by default", () => {
    expect(loadAuthConfig({}, "/tmp")).toEqual({ enabled: false });
  });

  it("loads a loopback passkey configuration", () => {
    const config = loadAuthConfig(
      {
        OKF_AUTH_MODE: "passkey",
        OKF_AUTH_SECRET: "a".repeat(32),
        OKF_PUBLIC_URL: "http://127.0.0.1:4173",
        OKF_AUTH_STORE: "auth.json",
        OKF_SESSION_TTL: "12h"
      },
      "/viewer"
    );
    expect(config).toMatchObject({
      enabled: true,
      publicOrigin: "http://127.0.0.1:4173",
      rpId: "127.0.0.1",
      secureCookie: false,
      sessionTtlMs: 12 * 60 * 60 * 1000,
      storePath: "/viewer/auth.json"
    });
  });

  it("fails closed for weak secrets and insecure public origins", () => {
    expect(() =>
      loadAuthConfig({
        OKF_AUTH_MODE: "passkey",
        OKF_AUTH_SECRET: "short",
        OKF_PUBLIC_URL: "https://viewer.example.com"
      })
    ).toThrow(/32 bytes/);
    expect(() =>
      loadAuthConfig({
        OKF_AUTH_MODE: "passkey",
        OKF_AUTH_SECRET: "a".repeat(32),
        OKF_PUBLIC_URL: "http://viewer.example.com"
      })
    ).toThrow(/HTTPS/);
  });

  it("parses administration durations", () => {
    expect(parseDuration("30m")).toBe(1_800_000);
    expect(parseDuration("24h")).toBe(86_400_000);
    expect(parseDuration("7d")).toBe(604_800_000);
    expect(() => parseDuration("tomorrow")).toThrow(/Invalid duration/);
  });
});

describe("auth store", () => {
  it("hashes, expires, revokes, and consumes invite tokens", () => {
    const filePath = temporaryStorePath();
    const store = new AuthStore(filePath);
    const created = store.createInvite({
      displayName: "Alice",
      slackUserId: "U123",
      scope: "read",
      expiresAt: new Date(Date.now() + 60_000)
    });

    expect(fs.readFileSync(filePath, "utf8")).not.toContain(created.token);
    expect(store.resolveInvite(created.token).user.displayName).toBe("Alice");

    store.consumeInviteAndAddCredential(created.invite.id, {
      id: "credential-one",
      userId: created.user.id,
      publicKey: "public-key",
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true
    });
    expect(() => store.resolveInvite(created.token)).toThrow(/invalid, expired, revoked, or already used/);

    const recovery = store.createInvite({
      userId: created.user.id,
      expiresAt: new Date(Date.now() + 60_000)
    });
    expect(recovery.user.id).toBe(created.user.id);
    store.revokeInvite(recovery.invite.id);
    expect(() => store.resolveInvite(recovery.token)).toThrow(/invalid, expired, revoked, or already used/);

    const expired = store.createInvite({
      displayName: "Expired",
      expiresAt: new Date(Date.now() - 1)
    });
    expect(() => store.resolveInvite(expired.token)).toThrow(/invalid, expired, revoked, or already used/);
  });

  it("invalidates a user's sessions when the user is disabled", () => {
    const filePath = temporaryStorePath();
    const store = new AuthStore(filePath);
    const created = store.createInvite({
      displayName: "Editor",
      scope: "edit",
      expiresAt: new Date(Date.now() + 60_000)
    });
    store.disableUser(created.user.id);
    const disabled = store.getUser(created.user.id);
    expect(disabled?.disabledAt).toBeTruthy();
    expect(disabled?.sessionVersion).toBe(2);
    expect(() => store.resolveInvite(created.token)).toThrow(/unavailable/);
  });

  it("sees invitations created by another process after startup", () => {
    const filePath = temporaryStorePath();
    const serverStore = new AuthStore(filePath);
    const administrationStore = new AuthStore(filePath);
    const created = administrationStore.createInvite({
      displayName: "Later invite",
      expiresAt: new Date(Date.now() + 60_000)
    });
    expect(serverStore.resolveInvite(created.token).user.displayName).toBe("Later invite");
  });
});

describe("sessions and authorization", () => {
  it("rejects tampered and expired signed sessions", () => {
    const secret = "s".repeat(32);
    const claims = { userId: "alice", version: 1, expiresAt: 20_000 };
    const token = createSessionToken(claims, secret);
    expect(verifySessionToken(token, secret, 10_000)).toEqual(claims);
    expect(verifySessionToken(`${token}x`, secret, 10_000)).toBeNull();
    expect(verifySessionToken(token, secret, 20_000)).toBeNull();
  });

  it("allows reads but denies edits for read-only sessions", () => {
    const storePath = temporaryStorePath();
    const config = loadAuthConfig({
      OKF_AUTH_MODE: "passkey",
      OKF_AUTH_SECRET: "s".repeat(32),
      OKF_PUBLIC_URL: "https://viewer.example.com",
      OKF_AUTH_STORE: storePath
    });
    if (!config.enabled) {
      throw new Error("Expected auth configuration");
    }
    const bootstrap = new AuthStore(storePath);
    const created = bootstrap.createInvite({
      displayName: "Reader",
      scope: "read",
      expiresAt: new Date(Date.now() + 60_000)
    });
    const service = new AuthService(config);
    const token = createSessionToken(
      {
        userId: created.user.id,
        version: created.user.sessionVersion,
        expiresAt: Date.now() + 60_000
      },
      config.secret
    );
    const request = fakeRequest(`okf_viewer_session=${token}`);

    expect(service.authorize(request, "read")?.displayName).toBe("Reader");
    expect(() => service.authorize(request, "edit")).toThrowError(AuthRequestError);
    expect(service.status(request).authenticated).toBe(true);

    service.store?.disableUser(created.user.id);
    expect(service.status(request).authenticated).toBe(false);
  });
});

describe("authentication ceremonies", () => {
  it("are single-use and expire", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const ceremonies = new CeremonyStore(5_000);
    const id = ceremonies.createAuthentication("challenge");
    expect(ceremonies.consume(id, "authentication")).toMatchObject({ challenge: "challenge" });
    expect(() => ceremonies.consume(id, "authentication")).toThrow(/invalid or expired/);

    const expiredId = ceremonies.createAuthentication("later");
    vi.setSystemTime(6_001);
    expect(() => ceremonies.consume(expiredId, "authentication")).toThrow(/invalid or expired/);
  });
});

describe("authentication rate limiting", () => {
  it("limits repeated requests per source and resets after its window", () => {
    const limiter = new AuthRateLimiter(2, 1_000);
    limiter.check("client", 1_000);
    limiter.check("client", 1_001);
    expect(() => limiter.check("client", 1_002)).toThrow(/Too many authentication requests/);
    expect(() => limiter.check("other-client", 1_002)).not.toThrow();
    expect(() => limiter.check("client", 2_000)).not.toThrow();
  });
});

describe("repository asset boundaries", () => {
  it("allows expected assets and rejects dotfiles and document reads", () => {
    expect(isAllowedRepoAssetPath("bundle/assets/diagram.svg")).toBe(true);
    expect(isAllowedRepoAssetPath("bundle/guide.pdf")).toBe(true);
    expect(isAllowedRepoAssetPath(".git/config")).toBe(false);
    expect(isAllowedRepoAssetPath("bundle/.context/source.png")).toBe(false);
    expect(isAllowedRepoAssetPath("bundle/secret.md")).toBe(false);
    expect(isAllowedRepoAssetPath("../outside.png")).toBe(false);
  });
});

function temporaryStorePath(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "okf-auth-test-"));
  temporaryDirectories.push(directory);
  return path.join(directory, "auth.json");
}

function fakeRequest(cookie: string): http.IncomingMessage {
  return {
    method: "GET",
    headers: { cookie }
  } as http.IncomingMessage;
}
