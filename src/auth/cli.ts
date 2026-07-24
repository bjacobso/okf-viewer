import { loadAuthConfig, parseDuration } from "./config.js";
import { AuthStore, type AccessScope } from "./store.js";

try {
  run(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : "Authentication command failed"}\n`);
  process.exitCode = 1;
}

function run(args: ReadonlyArray<string>): void {
  const command = args[0];
  const options = parseOptions(args.slice(1));
  const config = loadAuthConfig();
  if (!config.enabled) {
    throw new Error("Set OKF_AUTH_MODE=passkey before using authentication administration");
  }
  const store = new AuthStore(config.storePath);

  if (command === "create-invite") {
    const expiresIn = parseDuration(options.expires ?? "24h");
    const scope = parseScope(options.scope);
    const created = store.createInvite({
      ...(options["user-id"] ? { userId: options["user-id"] } : {}),
      ...(options.name ? { displayName: options.name } : {}),
      ...(options["slack-id"] ? { slackUserId: options["slack-id"] } : {}),
      ...(scope ? { scope } : {}),
      expiresAt: new Date(Date.now() + expiresIn)
    });
    process.stdout.write(
      [
        `Invite: ${created.invite.id}`,
        `User: ${created.user.displayName} (${created.user.id})`,
        `Scope: ${created.user.scope}`,
        `Expires: ${created.invite.expiresAt}`,
        `URL: ${config.publicOrigin}/join#${created.token}`,
        "",
        "This is the only plaintext copy of the invite token."
      ].join("\n") + "\n"
    );
    return;
  }

  if (command === "list") {
    const state = store.list();
    process.stdout.write(
      `${JSON.stringify(
        {
          users: state.users,
          invites: state.invites.map(({ tokenHash: _tokenHash, ...invite }) => invite),
          credentials: state.credentials.map(({ publicKey: _publicKey, ...credential }) => credential)
        },
        null,
        2
      )}\n`
    );
    return;
  }

  if (command === "revoke-invite") {
    store.revokeInvite(requiredOption(options, "invite-id"));
    process.stdout.write(`Revoked invite ${options["invite-id"]}\n`);
    return;
  }

  if (command === "disable-user") {
    store.disableUser(requiredOption(options, "user-id"));
    process.stdout.write(`Disabled user ${options["user-id"]}\n`);
    return;
  }

  throw new Error(
    "Usage: create-invite | list | revoke-invite --invite-id <id> | disable-user --user-id <id>"
  );
}

export function parseOptions(args: ReadonlyArray<string>): Record<string, string> {
  const options: Record<string, string> = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!key?.startsWith("--") || !value) {
      throw new Error(`Invalid option near ${key ?? "end of command"}`);
    }
    options[key.slice(2)] = value;
  }
  return options;
}

function parseScope(value: string | undefined): AccessScope | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value !== "read" && value !== "edit") {
    throw new Error("Scope must be read or edit");
  }
  return value;
}

function requiredOption(options: Record<string, string>, name: string): string {
  const value = options[name];
  if (!value) {
    throw new Error(`Missing --${name}`);
  }
  return value;
}
