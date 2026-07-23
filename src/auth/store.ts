import fs from "node:fs";
import path from "node:path";

import { randomBase64Url, sha256 } from "./crypto.js";

export type AccessScope = "read" | "edit";

export interface AuthUser {
  readonly id: string;
  readonly webAuthnUserId: string;
  readonly displayName: string;
  readonly slackUserId?: string;
  readonly scope: AccessScope;
  readonly disabledAt?: string;
  readonly sessionVersion: number;
  readonly createdAt: string;
}

export interface AuthInvite {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly consumedAt?: string;
  readonly revokedAt?: string;
}

export interface StoredCredential {
  readonly id: string;
  readonly userId: string;
  readonly publicKey: string;
  readonly counter: number;
  readonly transports?: ReadonlyArray<string>;
  readonly deviceType: string;
  readonly backedUp: boolean;
  readonly createdAt: string;
}

export interface AuthState {
  readonly version: 1;
  readonly users: ReadonlyArray<AuthUser>;
  readonly invites: ReadonlyArray<AuthInvite>;
  readonly credentials: ReadonlyArray<StoredCredential>;
}

export interface CreatedInvite {
  readonly invite: AuthInvite;
  readonly user: AuthUser;
  readonly token: string;
}

export class AuthStore {
  readonly #filePath: string;
  #state: AuthState;

  constructor(filePath: string) {
    this.#filePath = filePath;
    this.#state = readState(filePath);
  }

  list(): AuthState {
    this.#reload();
    return structuredClone(this.#state);
  }

  createInvite(input: {
    readonly displayName?: string;
    readonly slackUserId?: string;
    readonly scope?: AccessScope;
    readonly userId?: string;
    readonly expiresAt: Date;
  }): CreatedInvite {
    this.#reload();
    let user: AuthUser;
    if (input.userId) {
      const existing = this.#state.users.find((entry) => entry.id === input.userId);
      if (!existing) {
        throw new Error(`Unknown user: ${input.userId}`);
      }
      if (existing.disabledAt) {
        throw new Error(`Cannot invite disabled user: ${input.userId}`);
      }
      user = existing;
    } else {
      const displayName = input.displayName?.trim();
      if (!displayName) {
        throw new Error("A display name is required when creating a new user");
      }
      const createdAt = new Date().toISOString();
      user = {
        id: randomBase64Url(18),
        webAuthnUserId: randomBase64Url(32),
        displayName,
        ...(input.slackUserId?.trim() ? { slackUserId: input.slackUserId.trim() } : {}),
        scope: input.scope ?? "read",
        sessionVersion: 1,
        createdAt
      };
    }

    const token = randomBase64Url(32);
    const invite: AuthInvite = {
      id: randomBase64Url(18),
      userId: user.id,
      tokenHash: sha256(token),
      createdAt: new Date().toISOString(),
      expiresAt: input.expiresAt.toISOString()
    };

    this.#update({
      ...this.#state,
      users: input.userId ? this.#state.users : [...this.#state.users, user],
      invites: [...this.#state.invites, invite]
    });
    return { invite, user, token };
  }

  resolveInvite(token: string, now = new Date()): { invite: AuthInvite; user: AuthUser } {
    this.#reload();
    const tokenHash = sha256(token);
    const invite = this.#state.invites.find((entry) => entry.tokenHash === tokenHash);
    if (!invite || invite.revokedAt || invite.consumedAt || Date.parse(invite.expiresAt) <= now.getTime()) {
      throw new Error("Invite is invalid, expired, revoked, or already used");
    }
    const user = this.#state.users.find((entry) => entry.id === invite.userId);
    if (!user || user.disabledAt) {
      throw new Error("Invite user is unavailable");
    }
    return { invite, user };
  }

  consumeInviteAndAddCredential(
    inviteId: string,
    credential: Omit<StoredCredential, "createdAt">
  ): StoredCredential {
    this.#reload();
    const invite = this.#state.invites.find((entry) => entry.id === inviteId);
    if (!invite || invite.revokedAt || invite.consumedAt || Date.parse(invite.expiresAt) <= Date.now()) {
      throw new Error("Invite is no longer available");
    }
    if (credential.userId !== invite.userId) {
      throw new Error("Credential user does not match invite user");
    }
    if (this.#state.credentials.some((entry) => entry.id === credential.id)) {
      throw new Error("Credential is already registered");
    }

    const stored: StoredCredential = {
      ...credential,
      createdAt: new Date().toISOString()
    };
    const consumedAt = new Date().toISOString();
    this.#update({
      ...this.#state,
      invites: this.#state.invites.map((entry) =>
        entry.id === inviteId ? { ...entry, consumedAt } : entry
      ),
      credentials: [...this.#state.credentials, stored]
    });
    return stored;
  }

  findCredential(id: string): { credential: StoredCredential; user: AuthUser } | null {
    this.#reload();
    const credential = this.#state.credentials.find((entry) => entry.id === id);
    if (!credential) {
      return null;
    }
    const user = this.#state.users.find((entry) => entry.id === credential.userId);
    return user ? { credential, user } : null;
  }

  credentialsForUser(userId: string): ReadonlyArray<StoredCredential> {
    this.#reload();
    return this.#state.credentials.filter((entry) => entry.userId === userId);
  }

  getUser(userId: string): AuthUser | null {
    this.#reload();
    return this.#state.users.find((entry) => entry.id === userId) ?? null;
  }

  updateCredentialCounter(id: string, counter: number): void {
    this.#reload();
    if (!this.#state.credentials.some((entry) => entry.id === id)) {
      throw new Error("Credential not found");
    }
    this.#update({
      ...this.#state,
      credentials: this.#state.credentials.map((entry) =>
        entry.id === id ? { ...entry, counter } : entry
      )
    });
  }

  revokeInvite(inviteId: string): void {
    this.#reload();
    const invite = this.#state.invites.find((entry) => entry.id === inviteId);
    if (!invite) {
      throw new Error(`Unknown invite: ${inviteId}`);
    }
    const revokedAt = new Date().toISOString();
    this.#update({
      ...this.#state,
      invites: this.#state.invites.map((entry) =>
        entry.id === inviteId ? { ...entry, revokedAt } : entry
      )
    });
  }

  disableUser(userId: string): void {
    this.#reload();
    const user = this.#state.users.find((entry) => entry.id === userId);
    if (!user) {
      throw new Error(`Unknown user: ${userId}`);
    }
    const disabledAt = new Date().toISOString();
    this.#update({
      ...this.#state,
      users: this.#state.users.map((entry) =>
        entry.id === userId
          ? { ...entry, disabledAt, sessionVersion: entry.sessionVersion + 1 }
          : entry
      )
    });
  }

  #update(next: AuthState): void {
    writeState(this.#filePath, next);
    this.#state = next;
  }

  #reload(): void {
    this.#state = readState(this.#filePath);
  }
}

function readState(filePath: string): AuthState {
  if (!fs.existsSync(filePath)) {
    return { version: 1, users: [], invites: [], credentials: [] };
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as Partial<AuthState>;
  if (
    parsed.version !== 1 ||
    !Array.isArray(parsed.users) ||
    !Array.isArray(parsed.invites) ||
    !Array.isArray(parsed.credentials)
  ) {
    throw new Error(`Unsupported or malformed auth store: ${filePath}`);
  }
  return parsed as AuthState;
}

function writeState(filePath: string, state: AuthState): void {
  const directory = path.dirname(filePath);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const temporaryPath = path.join(directory, `.${path.basename(filePath)}.${process.pid}.tmp`);
  fs.writeFileSync(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600
  });
  fs.renameSync(temporaryPath, filePath);
}
