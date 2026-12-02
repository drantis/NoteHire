import "server-only";
import { adminClient, appUrl } from "./server-supabase";
import { decrypt, encrypt } from "./crypto";

export type Provider = "zoom" | "teams" | "slack";
export const PROVIDERS: Provider[] = ["zoom", "teams", "slack"];

export function isProvider(v: string): v is Provider {
  return (PROVIDERS as string[]).includes(v);
}

export interface IntegrationRow {
  id: string;
  user_id: string;
  provider: Provider;
  external_id: string | null;
  display_name: string | null;
  access_token_enc: string;
  refresh_token_enc: string | null;
  expires_at: string | null;
  meta: Record<string, string>;
}

interface OAuthConfig {
  clientId: string;
  clientSecret: string;
}

/** Credentials per provider. Returns null when the app has not been registered yet. */
export function oauthConfig(p: Provider): OAuthConfig | null {
  const env = process.env;
  const pairs: Record<Provider, [string | undefined, string | undefined]> = {
    zoom: [env.ZOOM_CLIENT_ID, env.ZOOM_CLIENT_SECRET],
    teams: [env.MS_CLIENT_ID, env.MS_CLIENT_SECRET],
    slack: [env.SLACK_CLIENT_ID, env.SLACK_CLIENT_SECRET],
  };
  const [clientId, clientSecret] = pairs[p];
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function redirectUri(p: Provider): string {
  return `${appUrl()}/api/integrations/${p}/callback`;
}

const MS_SCOPES = "offline_access User.Read Files.Read";
const SLACK_SCOPES = "chat:write,files:read,incoming-webhook";

export function authorizeUrl(p: Provider, state: string): string {
  const cfg = oauthConfig(p);
  if (!cfg) throw new Error(`${p} is not configured`);
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri(p),
    state,
  });
  switch (p) {
    case "zoom":
      q.set("response_type", "code");
      return `https://zoom.us/oauth/authorize?${q}`;
    case "teams":
      q.set("response_type", "code");
      q.set("response_mode", "query");
      q.set("scope", MS_SCOPES);
      q.set("prompt", "select_account");
      return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${q}`;
    case "slack":
      q.set("scope", SLACK_SCOPES);
      return `https://slack.com/oauth/v2/authorize?${q}`;
  }
}

interface TokenResult {
  accessToken: string;
  refreshToken?: string;
  expiresInSec?: number;
  externalId: string;
  displayName: string;
  meta?: Record<string, string>;
}

async function json<T>(res: Response, label: string): Promise<T> {
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${await res.text()}`);
  return (await res.json()) as T;
}

/** Exchange the OAuth code and look up who just connected. */
export async function exchangeCode(p: Provider, code: string): Promise<TokenResult> {
  const cfg = oauthConfig(p);
  if (!cfg) throw new Error(`${p} is not configured`);

  if (p === "zoom") {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const tok = await json<{ access_token: string; refresh_token: string; expires_in: number }>(
      await fetch("https://zoom.us/oauth/token", {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri("zoom"),
        }),
      }),
      "Zoom token exchange"
    );
    const me = await json<{ id: string; email: string; display_name?: string }>(
      await fetch("https://api.zoom.us/v2/users/me", {
        headers: { Authorization: `Bearer ${tok.access_token}` },
      }),
      "Zoom profile"
    );
    return {
      accessToken: tok.access_token,
      refreshToken: tok.refresh_token,
      expiresInSec: tok.expires_in,
      externalId: me.id,
      displayName: me.email ?? me.display_name ?? "Zoom account",
    };
  }

  if (p === "teams") {
    const tok = await json<{ access_token: string; refresh_token?: string; expires_in: number }>(
      await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          code,
          redirect_uri: redirectUri("teams"),
          grant_type: "authorization_code",
          scope: MS_SCOPES,
        }),
      }),
      "Microsoft token exchange"
    );
    const me = await json<{ id: string; displayName?: string; mail?: string; userPrincipalName?: string }>(
      await fetch("https://graph.microsoft.com/v1.0/me", {
        headers: { Authorization: `Bearer ${tok.access_token}` },
      }),
      "Microsoft profile"
    );
    return {
      accessToken: tok.access_token,
      refreshToken: tok.refresh_token,
      expiresInSec: tok.expires_in,
      externalId: me.id,
      displayName: me.mail ?? me.userPrincipalName ?? me.displayName ?? "Microsoft account",
    };
  }

  const tok = await json<{
    ok: boolean;
    error?: string;
    access_token: string;
    team: { id: string; name: string };
    incoming_webhook?: { url: string; channel: string };
  }>(
    await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: redirectUri("slack"),
      }),
    }),
    "Slack token exchange"
  );
  if (!tok.ok) throw new Error(`Slack: ${tok.error ?? "unknown error"}`);
  const meta: Record<string, string> = {};
  if (tok.incoming_webhook) {
    meta.webhook_enc = encrypt(tok.incoming_webhook.url);
    meta.channel = tok.incoming_webhook.channel;
  }
  return {
    accessToken: tok.access_token,
    externalId: tok.team.id,
    displayName: tok.team.name,
    meta,
  };
}

export async function saveIntegration(userId: string, p: Provider, t: TokenResult): Promise<void> {
  const { error } = await adminClient()
    .from("integrations")
    .upsert(
      {
        user_id: userId,
        provider: p,
        external_id: t.externalId,
        display_name: t.displayName,
        access_token_enc: encrypt(t.accessToken),
        refresh_token_enc: t.refreshToken ? encrypt(t.refreshToken) : null,
        expires_at: t.expiresInSec
          ? new Date(Date.now() + t.expiresInSec * 1000).toISOString()
          : null,
        meta: t.meta ?? {},
      },
      { onConflict: "user_id,provider" }
    );
  if (error) throw new Error(error.message);
}

export async function getIntegration(userId: string, p: Provider): Promise<IntegrationRow | null> {
  const { data } = await adminClient()
    .from("integrations")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", p)
    .maybeSingle();
  return (data as IntegrationRow | null) ?? null;
}

export async function findByExternalId(p: Provider, externalId: string): Promise<IntegrationRow | null> {
  const { data } = await adminClient()
    .from("integrations")
    .select("*")
    .eq("provider", p)
    .eq("external_id", externalId)
    .limit(1)
    .maybeSingle();
  return (data as IntegrationRow | null) ?? null;
}

/** Decrypted access token, refreshed first when it is about to expire. */
export async function getAccessToken(row: IntegrationRow): Promise<string> {
  const stillValid =
    !row.expires_at || new Date(row.expires_at).getTime() - Date.now() > 60_000;
  if (stillValid) return decrypt(row.access_token_enc);
  if (!row.refresh_token_enc) throw new Error(`${row.provider} session expired. Reconnect it.`);

  const cfg = oauthConfig(row.provider);
  if (!cfg) throw new Error(`${row.provider} is not configured`);
  const refresh = decrypt(row.refresh_token_enc);

  let tok: { access_token: string; refresh_token?: string; expires_in: number };
  if (row.provider === "zoom") {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    tok = await json(
      await fetch("https://zoom.us/oauth/token", {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
      }),
      "Zoom refresh"
    );
  } else {
    tok = await json(
      await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          grant_type: "refresh_token",
          refresh_token: refresh,
          scope: MS_SCOPES,
        }),
      }),
      "Microsoft refresh"
    );
  }

  await adminClient()
    .from("integrations")
    .update({
      access_token_enc: encrypt(tok.access_token),
      // Zoom rotates refresh tokens on every use. Keep the new one.
      refresh_token_enc: tok.refresh_token ? encrypt(tok.refresh_token) : row.refresh_token_enc,
      expires_at: new Date(Date.now() + tok.expires_in * 1000).toISOString(),
    })
    .eq("id", row.id);
  return tok.access_token;
}

/* ---------- Recordings the user can import by hand ---------- */

export interface RemoteRecording {
  id: string;
  title: string;
  startedAt: string;
  sizeBytes?: number;
  /** Opaque value the import endpoint needs */
  ref: string;
}

export async function listZoomRecordings(row: IntegrationRow): Promise<RemoteRecording[]> {
  const token = await getAccessToken(row);
  const to = new Date();
  const from = new Date(Date.now() - 29 * 24 * 3600 * 1000); // Zoom caps the range at one month
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const data = await json<{
    meetings?: {
      uuid: string;
      topic: string;
      start_time: string;
      recording_files?: {
        id: string;
        file_type: string;
        recording_type?: string;
        file_size?: number;
        download_url: string;
        status?: string;
      }[];
    }[];
  }>(
    await fetch(
      `https://api.zoom.us/v2/users/me/recordings?from=${day(from)}&to=${day(to)}&page_size=50`,
      { headers: { Authorization: `Bearer ${token}` } }
    ),
    "Zoom recordings"
  );
  const out: RemoteRecording[] = [];
  for (const m of data.meetings ?? []) {
    const file = pickZoomFile(m.recording_files ?? []);
    if (!file) continue;
    out.push({
      id: m.uuid,
      title: m.topic,
      startedAt: m.start_time,
      sizeBytes: file.file_size,
      ref: file.download_url,
    });
  }
  return out;
}

/** Audio-only M4A is smallest and transcribes cleanest. Fall back to the MP4. */
export function pickZoomFile<T extends { file_type: string; recording_type?: string; status?: string }>(
  files: T[]
): T | undefined {
  const done = files.filter((f) => !f.status || f.status === "completed");
  return (
    done.find((f) => f.file_type === "M4A" || f.recording_type === "audio_only") ??
    done.find((f) => f.file_type === "MP4")
  );
}

export async function listTeamsRecordings(row: IntegrationRow): Promise<RemoteRecording[]> {
  const token = await getAccessToken(row);
  // New Teams saves meeting recordings to the organizer's OneDrive, in /Recordings.
  const res = await fetch(
    "https://graph.microsoft.com/v1.0/me/drive/root:/Recordings:/children?$top=100",
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 404) return [];
  const data = await json<{
    value: {
      id: string;
      name: string;
      size?: number;
      createdDateTime: string;
      file?: { mimeType?: string };
    }[];
  }>(res, "Teams recordings");
  return data.value
    .filter((f) => /^(video|audio)\//.test(f.file?.mimeType ?? ""))
    .sort((a, b) => b.createdDateTime.localeCompare(a.createdDateTime))
    .map((f) => ({
      id: f.id,
      title: f.name.replace(/\.[a-z0-9]+$/i, "").replace(/-\d{8}_\d{6}-Meeting Recording$/i, ""),
      startedAt: f.createdDateTime,
      sizeBytes: f.size,
      ref: f.id,
    }));
}

/** Fresh pre-authenticated download URL for a OneDrive item. Deepgram can fetch it directly. */
export async function teamsDownloadUrl(row: IntegrationRow, itemId: string): Promise<string> {
  const token = await getAccessToken(row);
  const item = await json<Record<string, unknown>>(
    await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(itemId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    "Teams item"
  );
  const url = item["@microsoft.graph.downloadUrl"];
  if (typeof url !== "string") throw new Error("OneDrive did not return a download URL");
  return url;
}
