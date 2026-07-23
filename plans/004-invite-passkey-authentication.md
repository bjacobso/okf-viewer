---
type: Plan
title: "Invite-enrolled passkey authentication"
description: Add lightweight hosted authentication using person-specific invite links, passkeys, revocable identities, and read/edit access scopes.
tags: [authentication, passkeys, webauthn, invites, security, hosting]
status: implemented
date: 2026-07-22
---

# Invite-Enrolled Passkey Authentication

## Goal

Allow an OKF Viewer instance to be exposed on a stable HTTPS URL without passwords, SAML, Google sign-in, or a full identity provider.

An administrator sends a person-specific, single-use invite link through a trusted channel such as a Slack DM. The recipient uses that invite to register a passkey. Future visits use the passkey to identify and authenticate the person, then receive a short-lived application session.

The existing local-first workflow remains unchanged when authentication is not explicitly enabled.

## Identity And Trust Model

The system separates bootstrap identity from continuing authentication:

- An invite record says who the administrator intends to enroll.
- Possession of the invite token allows its holder to claim that identity.
- A successfully registered passkey becomes a durable credential for that identity.
- Later passkey assertions identify the stored user through the credential ID and opaque WebAuthn user handle.
- A passkey proves control of a registered credential. It does not independently prove that the person who claimed the invite has the intended real-world identity.

For lightweight internal use, a short-lived invite sent by Slack DM is the bootstrap trust boundary. A forwarded or intercepted unclaimed invite can be claimed by someone else. Administrators must be able to see claims, revoke unused invites, disable users, and issue recovery invites.

## User Experience

### Enrollment

1. An administrator creates an invite with a display name, optional Slack user ID, scope, and expiration.
2. The CLI prints a URL such as `https://viewer.example.com/join#<token>`.
3. The fragment token is read by the client and submitted to the server only when the recipient starts enrollment. It is not sent in the initial HTTP request or ordinary referrer headers.
4. The page displays the intended identity and asks the recipient to create a passkey.
5. The browser performs a WebAuthn registration ceremony with user verification required.
6. The server verifies the challenge, origin, relying-party ID, and response signature.
7. The server stores the public credential, consumes the invite, and issues a signed session cookie.
8. The client removes the invite token from the URL.

### Returning Sign-In

1. The visitor selects **Sign in with a passkey**.
2. The server creates a short-lived WebAuthn authentication challenge without a username or credential allow-list.
3. The browser selects a discoverable credential for the viewer's relying-party ID.
4. The server finds the stored credential, verifies the assertion and user handle, updates the credential counter, and issues a session cookie.

### Recovery

- A user may register multiple passkeys by claiming additional invites attached to the same user record.
- An administrator can issue a new recovery invite for an existing user.
- Disabling a user invalidates all of that user's sessions and credentials.
- No password or email recovery path is introduced.

## Configuration

Authentication is opt-in:

```sh
OKF_AUTH_MODE=passkey
OKF_AUTH_SECRET=<at-least-32-random-bytes>
OKF_AUTH_STORE=/persistent/path/okf-auth.json
OKF_PUBLIC_URL=https://viewer.example.com
OKF_RP_ID=viewer.example.com
npm run dev -- --root /path/to/knowledge
```

Configuration rules:

- `OKF_AUTH_MODE=passkey` enables authentication.
- `OKF_AUTH_SECRET` is required and signs session cookies.
- `OKF_AUTH_STORE` selects the persistent authentication store.
- `OKF_PUBLIC_URL` must be an HTTPS origin in passkey mode, except that loopback HTTP is allowed for local development.
- `OKF_RP_ID` defaults to the public URL hostname and must be that hostname or a registrable parent domain.
- `HOST` controls the listening interface and continues to default to `127.0.0.1`.
- `PORT` continues to default to `4173`.

The production server should remain behind an HTTPS reverse proxy or managed tunnel. TLS termination must preserve the configured public origin.

## Persistent Data

The first implementation uses a small atomically-written JSON store because OKF Viewer is a single-process tool and should not require database administration.

The store contains:

- Users: opaque ID, random WebAuthn user handle, display name, optional Slack user ID, access scope, disabled state, and session version.
- Invites: random ID, user ID, SHA-256 token hash, creation time, expiration, consumption time, and revocation time.
- Credentials: WebAuthn credential ID, user ID, public key, counter, transports, backup metadata, and creation time.

Invite secrets and session tokens are never stored in plaintext. Private passkey keys and biometric data never reach the server.

Writes use a temporary file followed by an atomic rename. File permissions are restricted to the current user where supported.

## Authorization

There are two application scopes:

- `read`: browse, search, validate, inspect relationships, and retrieve approved document assets.
- `edit`: all read access plus concept creation and deck conversion.

When authentication is enabled:

- Every `/api/*` route requires an authenticated session.
- Mutating endpoints require `edit`.
- The client hides authoring actions for read-only users.
- Authentication ceremony endpoints remain public.
- Static application assets remain public because they contain no repository content and are needed to render the sign-in screen.

When authentication is disabled, requests behave as the local application does today and receive implicit edit access.

## HTTP Surface

```text
GET  /auth/status
POST /auth/invite
POST /auth/register/options
POST /auth/register/verify
POST /auth/login/options
POST /auth/login/verify
POST /auth/logout
```

Registration requests carry an invite token and a server-issued ceremony ID. Authentication and registration challenges are random, single-use, held only in memory, and expire after five minutes.

Authenticated API failures use:

- `401` when no valid session exists.
- `403` when the identity lacks the required scope.

## Session Design

- Sessions are signed, opaque-to-the-client cookies containing a random user ID, scope, session version, and expiration.
- Cookies use `HttpOnly`, `Secure` in HTTPS deployments, `SameSite=Lax`, and `Path=/`.
- Session signatures use HMAC-SHA-256 and constant-time comparison.
- Sessions expire after seven days by default.
- Disabling a user or increasing their session version invalidates existing cookies.
- Logout clears the browser cookie.

## Security Requirements

- Require at least 256 bits of entropy for invite tokens.
- Hash invite tokens with SHA-256 before persistence.
- Require user verification during WebAuthn registration and authentication.
- Use random opaque WebAuthn user handles; do not use names, email addresses, or Slack IDs as handles.
- Validate expected challenge, origin, relying-party ID, credential ID, and user handle.
- Consume challenges once, including failed verification attempts.
- Limit JSON request bodies.
- Validate mutating-request origins while authentication is enabled.
- Send `Cache-Control: no-store` for authentication and repository responses.
- Add `Content-Security-Policy`, `Referrer-Policy`, `X-Content-Type-Options`, and frame-denial headers.
- Do not expose arbitrary files from the repository root. `/api/file` must reject dotfiles and paths outside indexed content or approved non-sensitive asset types.
- Avoid logging invite tokens, session cookies, or WebAuthn responses.

## Administration CLI

Add:

```sh
npm run auth -- create-invite --name "Alice Smith" --slack-id U123 --scope read --expires 24h
npm run auth -- create-invite --user-id <id> --expires 24h
npm run auth -- list
npm run auth -- revoke-invite --invite-id <id>
npm run auth -- disable-user --user-id <id>
```

`create-invite` prints the only plaintext copy of the invite token. `OKF_PUBLIC_URL` supplies the link origin.

## Implementation Shape

```text
src/auth/
  config.ts
  crypto.ts
  store.ts
  service.ts
  cli.ts
src/web/client/
  auth.ts
  components/AuthGate.tsx
```

Use `@simplewebauthn/server` for server-side registration and assertion verification and `@simplewebauthn/browser` for browser ceremonies. Do not implement WebAuthn binary parsing or signature verification directly.

## Testing

Add focused unit and integration coverage for:

- Auth-disabled compatibility.
- Configuration validation.
- Invite creation, hashing, expiration, revocation, and single-use consumption.
- Existing-user recovery invites.
- Signed session creation, validation, expiration, and invalidation.
- Read versus edit authorization.
- Challenge creation, expiration, and single-use behavior.
- User-handle and credential lookup behavior.
- Repository file-route dotfile and extension restrictions.
- CLI duration and argument parsing.

Cryptographic WebAuthn responses are verified by the upstream library. Local tests should isolate the surrounding state transitions and authorization behavior rather than recreate authenticators.

## Exit Criteria

- The specification is included alongside the implementation.
- Local mode still runs without authentication configuration.
- Passkey mode fails closed when required configuration is missing.
- A person-specific invite can register a passkey and start a session.
- A registered discoverable passkey can sign in without a username.
- Read-only identities cannot use authoring APIs or see authoring controls.
- Invites and users can be administered from the CLI.
- Sensitive arbitrary repository files are not served.
- `npm test`, `npm run build`, and `npm run build:web` pass.

## Implementation Summary

Implemented on 2026-07-22:

- Added opt-in passkey configuration with stable-origin, relying-party ID, session TTL, secret-strength, and HTTPS validation.
- Added an atomically persisted JSON authentication store for users, hashed single-use invites, and public WebAuthn credentials.
- Added administration commands for new and recovery invites, redacted state listing, invite revocation, and user disabling.
- Added discoverable-passkey registration and username-free authentication through SimpleWebAuthn with required user verification and single-use in-memory challenges.
- Added signed `HttpOnly`, `SameSite=Lax`, production-`Secure` sessions with expiration and user-level invalidation.
- Added `read` and `edit` authorization enforcement, read-only client controls, automatic expired-session handling, origin validation, request-size limits, authentication rate limiting, and security headers.
- Restricted repository asset serving by path, extension, dotfile boundary, root boundary, and realpath boundary to prevent traversal and symlink escapes.
- Added the invite inspection, enrollment, login, identity, scope, and logout interface to the React client.
- Documented deployment and administration in the README.
- Added focused tests for configuration, invitation lifecycle, recovery invites, cross-process store refresh, sessions, authorization, challenges, rate limiting, and repository asset boundaries.
- Verified 42 tests, TypeScript compilation, the production web build, a zero-vulnerability production dependency audit, auth-enabled API smoke tests, and auth-disabled compatibility.
