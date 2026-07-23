import type http from "node:http";

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransportFuture,
  RegistrationResponseJSON
} from "@simplewebauthn/server";

import type { AuthConfig } from "./config.js";
import {
  decodeBytes,
  encodeBytes,
  randomBase64Url
} from "./crypto.js";
import { createSessionToken, verifySessionToken } from "./session.js";
import { AuthStore, type AccessScope, type AuthUser } from "./store.js";

const SESSION_COOKIE = "okf_viewer_session";

export interface AuthenticatedIdentity {
  readonly enabled: boolean;
  readonly authenticated: boolean;
  readonly user: {
    readonly id: string;
    readonly displayName: string;
    readonly scope: AccessScope;
  } | null;
}

export class AuthRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthRequestError";
    this.status = status;
  }
}

type Ceremony =
  | {
      readonly kind: "registration";
      readonly challenge: string;
      readonly inviteId: string;
      readonly userId: string;
      readonly expiresAt: number;
    }
  | {
      readonly kind: "authentication";
      readonly challenge: string;
      readonly expiresAt: number;
    };

export class CeremonyStore {
  readonly #ttlMs: number;
  readonly #entries = new Map<string, Ceremony>();

  constructor(ttlMs: number) {
    this.#ttlMs = ttlMs;
  }

  createRegistration(challenge: string, inviteId: string, userId: string): string {
    return this.#create({
      kind: "registration",
      challenge,
      inviteId,
      userId,
      expiresAt: Date.now() + this.#ttlMs
    });
  }

  createAuthentication(challenge: string): string {
    return this.#create({
      kind: "authentication",
      challenge,
      expiresAt: Date.now() + this.#ttlMs
    });
  }

  consume(id: string, expectedKind: Ceremony["kind"]): Ceremony {
    const ceremony = this.#entries.get(id);
    this.#entries.delete(id);
    if (!ceremony || ceremony.kind !== expectedKind || ceremony.expiresAt <= Date.now()) {
      throw new AuthRequestError(400, "Authentication ceremony is invalid or expired");
    }
    return ceremony;
  }

  #create(ceremony: Ceremony): string {
    this.#prune();
    if (this.#entries.size >= 10_000) {
      throw new AuthRequestError(503, "Too many authentication ceremonies are active");
    }
    const id = randomBase64Url(18);
    this.#entries.set(id, ceremony);
    return id;
  }

  #prune(): void {
    const now = Date.now();
    for (const [id, ceremony] of this.#entries) {
      if (ceremony.expiresAt <= now) {
        this.#entries.delete(id);
      }
    }
  }
}

export class AuthService {
  readonly config: AuthConfig;
  readonly store: AuthStore | null;
  readonly #ceremonies: CeremonyStore | null;

  constructor(config: AuthConfig) {
    this.config = config;
    this.store = config.enabled ? new AuthStore(config.storePath) : null;
    this.#ceremonies = config.enabled ? new CeremonyStore(config.ceremonyTtlMs) : null;
  }

  status(request: http.IncomingMessage): AuthenticatedIdentity {
    if (!this.config.enabled) {
      return {
        enabled: false,
        authenticated: true,
        user: { id: "local", displayName: "Local user", scope: "edit" }
      };
    }
    const user = this.#userFromRequest(request);
    return {
      enabled: true,
      authenticated: Boolean(user),
      user: user ? publicUser(user) : null
    };
  }

  authorize(request: http.IncomingMessage, requiredScope: AccessScope): AuthUser | null {
    if (!this.config.enabled) {
      return null;
    }
    const user = this.#userFromRequest(request);
    if (!user) {
      throw new AuthRequestError(401, "Authentication required");
    }
    if (requiredScope === "edit" && user.scope !== "edit") {
      throw new AuthRequestError(403, "Edit access required");
    }
    return user;
  }

  validateRequestOrigin(request: http.IncomingMessage): void {
    if (!this.config.enabled || request.method === "GET" || request.method === "HEAD") {
      return;
    }
    const origin = request.headers.origin;
    if (origin !== this.config.publicOrigin) {
      throw new AuthRequestError(403, "Request origin is not allowed");
    }
  }

  async registrationOptions(token: string): Promise<unknown> {
    const config = this.#enabledConfig();
    const store = this.#enabledStore();
    const ceremonies = this.#enabledCeremonies();
    const { invite, user } = this.#resolveInvite(token);
    const credentials = store.credentialsForUser(user.id);
    const options = await generateRegistrationOptions({
      rpName: "OKF Viewer",
      rpID: config.rpId,
      userID: decodeBytes(user.webAuthnUserId),
      userName: user.slackUserId ?? user.id,
      userDisplayName: user.displayName,
      attestationType: "none",
      excludeCredentials: credentials.map((credential) => ({
        id: credential.id,
        ...(credential.transports
          ? { transports: credential.transports as AuthenticatorTransportFuture[] }
          : {})
      })),
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required"
      }
    });
    const ceremonyId = ceremonies.createRegistration(options.challenge, invite.id, user.id);
    return {
      ceremonyId,
      displayName: user.displayName,
      options
    };
  }

  inviteDetails(token: string): { readonly displayName: string; readonly scope: AccessScope } {
    const { user } = this.#resolveInvite(token);
    return {
      displayName: user.displayName,
      scope: user.scope
    };
  }

  async verifyRegistration(input: {
    readonly token: string;
    readonly ceremonyId: string;
    readonly response: RegistrationResponseJSON;
  }): Promise<{ user: AuthenticatedIdentity["user"]; cookie: string }> {
    const config = this.#enabledConfig();
    const store = this.#enabledStore();
    const ceremony = this.#enabledCeremonies().consume(input.ceremonyId, "registration");
    if (ceremony.kind !== "registration") {
      throw new AuthRequestError(400, "Invalid registration ceremony");
    }
    const { invite, user } = this.#resolveInvite(input.token);
    if (invite.id !== ceremony.inviteId || user.id !== ceremony.userId) {
      throw new AuthRequestError(400, "Invite does not match registration ceremony");
    }

    const verification = await asVerificationRequest(
      verifyRegistrationResponse({
        response: input.response,
        expectedChallenge: ceremony.challenge,
        expectedOrigin: config.publicOrigin,
        expectedRPID: config.rpId,
        requireUserVerification: true
      }),
      "Passkey registration could not be verified"
    );
    if (!verification.verified) {
      throw new AuthRequestError(400, "Passkey registration could not be verified");
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    try {
      store.consumeInviteAndAddCredential(invite.id, {
        id: credential.id,
        userId: user.id,
        publicKey: encodeBytes(credential.publicKey),
        counter: credential.counter,
        ...(credential.transports ? { transports: credential.transports } : {}),
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp
      });
    } catch {
      throw new AuthRequestError(400, "Invite is no longer available");
    }
    return {
      user: publicUser(user),
      cookie: this.#sessionCookie(user)
    };
  }

  async authenticationOptions(): Promise<unknown> {
    const config = this.#enabledConfig();
    const options = await generateAuthenticationOptions({
      rpID: config.rpId,
      userVerification: "required"
    });
    const ceremonyId = this.#enabledCeremonies().createAuthentication(options.challenge);
    return { ceremonyId, options };
  }

  async verifyAuthentication(input: {
    readonly ceremonyId: string;
    readonly response: AuthenticationResponseJSON;
  }): Promise<{ user: AuthenticatedIdentity["user"]; cookie: string }> {
    const config = this.#enabledConfig();
    const store = this.#enabledStore();
    const ceremony = this.#enabledCeremonies().consume(input.ceremonyId, "authentication");
    const found = store.findCredential(input.response.id);
    if (!found || found.user.disabledAt) {
      throw new AuthRequestError(400, "Passkey is not registered");
    }
    const userHandle = input.response.response.userHandle;
    if (!userHandle || userHandle !== found.user.webAuthnUserId) {
      throw new AuthRequestError(400, "Passkey user handle does not match");
    }

    const verification = await asVerificationRequest(
      verifyAuthenticationResponse({
        response: input.response,
        expectedChallenge: ceremony.challenge,
        expectedOrigin: config.publicOrigin,
        expectedRPID: config.rpId,
        credential: {
          id: found.credential.id,
          publicKey: decodeBytes(found.credential.publicKey),
          counter: found.credential.counter,
          ...(found.credential.transports
            ? { transports: found.credential.transports as AuthenticatorTransportFuture[] }
            : {})
        },
        requireUserVerification: true
      }),
      "Passkey authentication could not be verified"
    );
    if (!verification.verified) {
      throw new AuthRequestError(400, "Passkey authentication could not be verified");
    }
    store.updateCredentialCounter(found.credential.id, verification.authenticationInfo.newCounter);
    return {
      user: publicUser(found.user),
      cookie: this.#sessionCookie(found.user)
    };
  }

  clearSessionCookie(): string {
    const secure = this.config.enabled && this.config.secureCookie ? "; Secure" : "";
    return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
  }

  #sessionCookie(user: AuthUser): string {
    const config = this.#enabledConfig();
    const expiresAt = Date.now() + config.sessionTtlMs;
    const token = createSessionToken(
      {
        userId: user.id,
        version: user.sessionVersion,
        expiresAt
      },
      config.secret
    );
    const secure = config.secureCookie ? "; Secure" : "";
    return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(config.sessionTtlMs / 1000)}${secure}`;
  }

  #userFromRequest(request: http.IncomingMessage): AuthUser | null {
    const config = this.#enabledConfig();
    const store = this.#enabledStore();
    const value = parseCookies(request.headers.cookie ?? "")[SESSION_COOKIE];
    if (!value) {
      return null;
    }
    const claims = verifySessionToken(value, config.secret);
    if (!claims) {
      return null;
    }
    const user = store.getUser(claims.userId);
    if (!user || user.disabledAt || user.sessionVersion !== claims.version) {
      return null;
    }
    return user;
  }

  #enabledConfig(): Extract<AuthConfig, { enabled: true }> {
    if (!this.config.enabled) {
      throw new AuthRequestError(404, "Passkey authentication is disabled");
    }
    return this.config;
  }

  #enabledStore(): AuthStore {
    if (!this.store) {
      throw new AuthRequestError(404, "Passkey authentication is disabled");
    }
    return this.store;
  }

  #enabledCeremonies(): CeremonyStore {
    if (!this.#ceremonies) {
      throw new AuthRequestError(404, "Passkey authentication is disabled");
    }
    return this.#ceremonies;
  }

  #resolveInvite(token: string): ReturnType<AuthStore["resolveInvite"]> {
    try {
      return this.#enabledStore().resolveInvite(token);
    } catch {
      throw new AuthRequestError(400, "Invite is invalid, expired, revoked, or already used");
    }
  }
}

function parseCookies(value: string): Record<string, string> {
  return Object.fromEntries(
    value
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separator = part.indexOf("=");
        return separator === -1
          ? [part, ""]
          : [part.slice(0, separator), part.slice(separator + 1)];
      })
  );
}

function publicUser(user: AuthUser): NonNullable<AuthenticatedIdentity["user"]> {
  return {
    id: user.id,
    displayName: user.displayName,
    scope: user.scope
  };
}

async function asVerificationRequest<T>(promise: Promise<T>, message: string): Promise<T> {
  try {
    return await promise;
  } catch {
    throw new AuthRequestError(400, message);
  }
}
