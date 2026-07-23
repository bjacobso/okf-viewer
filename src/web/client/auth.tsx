import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration
} from "@simplewebauthn/browser";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON
} from "@simplewebauthn/browser";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";

export interface AuthUser {
  readonly id: string;
  readonly displayName: string;
  readonly scope: "read" | "edit";
}

interface AuthStatus {
  readonly enabled: boolean;
  readonly authenticated: boolean;
  readonly user: AuthUser | null;
}

interface AuthContextValue extends AuthStatus {
  readonly canEdit: boolean;
  readonly logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthGate({ children }: { readonly children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    const next = await getJson<AuthStatus>("/auth/status");
    setStatus(next);
  }, []);

  useEffect(() => {
    void loadStatus().catch((cause) => {
      setError(cause instanceof Error ? cause.message : "Unable to check authentication");
    });
  }, [loadStatus]);

  useEffect(() => {
    const handleAuthenticationRequired = () => {
      void loadStatus();
    };
    window.addEventListener("okf-auth-required", handleAuthenticationRequired);
    return () => window.removeEventListener("okf-auth-required", handleAuthenticationRequired);
  }, [loadStatus]);

  const logout = useCallback(async () => {
    await postJson("/auth/logout", {});
    setStatus((current) =>
      current ? { enabled: current.enabled, authenticated: false, user: null } : current
    );
  }, []);

  const context = useMemo<AuthContextValue | null>(
    () =>
      status
        ? {
            ...status,
            canEdit: status.user?.scope === "edit",
            logout
          }
        : null,
    [logout, status]
  );

  if (error) {
    return <CenteredMessage><Alert severity="error">{error}</Alert></CenteredMessage>;
  }
  if (!status || !context) {
    return <CenteredMessage><CircularProgress /></CenteredMessage>;
  }
  if (status.enabled && (!status.authenticated || readInviteToken())) {
    return <AuthScreen onAuthenticated={loadStatus} />;
  }
  return <AuthContext.Provider value={context}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthGate");
  }
  return value;
}

function AuthScreen({ onAuthenticated }: { readonly onAuthenticated: () => Promise<void> }) {
  const [busy, setBusy] = useState<"register" | "login" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<{
    readonly displayName: string;
    readonly scope: "read" | "edit";
  } | null>(null);
  const inviteToken = readInviteToken();
  const supportsWebAuthn = browserSupportsWebAuthn();

  useEffect(() => {
    if (!inviteToken) {
      return;
    }
    void postJson<{
      readonly displayName: string;
      readonly scope: "read" | "edit";
    }>("/auth/invite", { token: inviteToken })
      .then(setInvite)
      .catch((cause) => {
        setError(authErrorMessage(cause, "Unable to inspect invitation"));
      });
  }, [inviteToken]);

  const register = async () => {
    if (!inviteToken) {
      return;
    }
    setBusy("register");
    setError(null);
    try {
      const start = await postJson<{
        readonly ceremonyId: string;
        readonly displayName: string;
        readonly options: PublicKeyCredentialCreationOptionsJSON;
      }>("/auth/register/options", { token: inviteToken });
      const response = await startRegistration({ optionsJSON: start.options });
      await postJson("/auth/register/verify", {
        token: inviteToken,
        ceremonyId: start.ceremonyId,
        response
      });
      window.history.replaceState(null, "", "/");
      await onAuthenticated();
    } catch (cause) {
      setError(authErrorMessage(cause, "Unable to create passkey"));
    } finally {
      setBusy(null);
    }
  };

  const login = async () => {
    setBusy("login");
    setError(null);
    try {
      const start = await postJson<{
        readonly ceremonyId: string;
        readonly options: PublicKeyCredentialRequestOptionsJSON;
      }>("/auth/login/options", {});
      const response = await startAuthentication({ optionsJSON: start.options });
      await postJson("/auth/login/verify", {
        ceremonyId: start.ceremonyId,
        response
      });
      await onAuthenticated();
    } catch (cause) {
      setError(authErrorMessage(cause, "Unable to sign in with passkey"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <CenteredMessage>
      <Paper variant="outlined" sx={{ width: "min(440px, 100%)", p: { xs: 3, sm: 4 } }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h1" fontSize={28}>
              OKF Viewer
            </Typography>
            <Typography color="text.secondary" mt={0.75}>
              {inviteToken
                ? invite
                  ? `You’ve been invited as ${invite.displayName} with ${invite.scope} access.`
                  : "Checking your invitation…"
                : "Sign in to view this knowledge repository."}
            </Typography>
          </Box>
          {!supportsWebAuthn ? (
            <Alert severity="error">This browser does not support passkeys.</Alert>
          ) : null}
          {inviteToken ? (
            <Button
              size="large"
              variant="contained"
              disabled={!supportsWebAuthn || !invite || busy !== null}
              onClick={() => void register()}
            >
              {busy === "register" ? "Creating passkey…" : "Create passkey"}
            </Button>
          ) : null}
          <Button
            size="large"
            variant={inviteToken ? "outlined" : "contained"}
            disabled={!supportsWebAuthn || busy !== null}
            onClick={() => void login()}
          >
            {busy === "login" ? "Signing in…" : "Sign in with a passkey"}
          </Button>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Typography variant="caption" color="text.secondary">
            Your passkey stays with your device or passkey provider. OKF Viewer stores only its
            public credential.
          </Typography>
        </Stack>
      </Paper>
    </CenteredMessage>
  );
}

function CenteredMessage({ children }: { readonly children: ReactNode }) {
  return (
    <Stack minHeight="100vh" alignItems="center" justifyContent="center" sx={{ p: 3 }}>
      {children}
    </Stack>
  );
}

function readInviteToken(): string | null {
  if (window.location.pathname !== "/join") {
    return null;
  }
  const token = window.location.hash.slice(1);
  return /^[A-Za-z0-9_-]{40,}$/.test(token) ? token : null;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  return readResponse<T>(response);
}

async function postJson<T = unknown>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return readResponse<T>(response);
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = (await response.json()) as { readonly error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? `Request failed with status ${response.status}`);
  }
  return body as T;
}

function authErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof DOMException && cause.name === "NotAllowedError") {
    return "The passkey request was cancelled or timed out.";
  }
  return cause instanceof Error ? cause.message : fallback;
}
