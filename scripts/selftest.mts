// Run: node --conditions=react-server --experimental-strip-types scripts/selftest.mts
// Exercises the security-critical helpers and the webhook endpoints against a running dev server.
import { createHmac } from "node:crypto";
import { encrypt, decrypt, signState, verifyState } from "../src/lib/crypto.ts";

process.env.TOKEN_ENC_KEY = "ab".repeat(32);
const base = process.env.BASE ?? "http://localhost:3100";
let failed = 0;
const check = (name: string, ok: boolean) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed++;
};
const hmac = (secret: string, msg: string) => createHmac("sha256", secret).update(msg).digest("hex");

// --- crypto ---
const secret = "refresh-token-value";
const enc = encrypt(secret);
check("encrypt/decrypt round trip", decrypt(enc) === secret);
check("ciphertext is not plaintext", !enc.includes(secret));
check("each encryption uses a fresh IV", encrypt(secret) !== enc);
let tampered = false;
try {
  const parts = enc.split(".");
  parts[2] = Buffer.from("x".repeat(parts[2].length)).toString("base64url");
  decrypt(parts.join("."));
} catch {
  tampered = true;
}
check("tampered ciphertext is rejected", tampered);

// --- OAuth state ---
const st = signState("user-1", "zoom");
check("valid state verifies", verifyState(st, "zoom")?.userId === "user-1");
check("state for another provider is rejected", verifyState(st, "slack") === null);
check("forged state is rejected", verifyState(st.slice(0, -2) + "xx", "zoom") === null);
check("garbage state is rejected", verifyState("nope", "zoom") === null);

// --- Zoom webhook ---
const zoomBody = (o: object) => JSON.stringify(o);
const zoomHeaders = (raw: string, ts = String(Math.floor(Date.now() / 1000)), secretKey = "zoomsecret") => ({
  "content-type": "application/json",
  "x-zm-request-timestamp": ts,
  "x-zm-signature": `v0=${hmac(secretKey, `v0:${ts}:${raw}`)}`,
});

let raw = zoomBody({ event: "endpoint.url_validation", payload: { plainToken: "abc123" } });
let res = await fetch(`${base}/api/webhooks/zoom`, { method: "POST", body: raw, headers: { "content-type": "application/json" } });
let json = await res.json();
check("zoom url_validation answers with HMAC of plainToken", res.status === 200 && json.encryptedToken === hmac("zoomsecret", "abc123"));

raw = zoomBody({ event: "recording.completed", payload: { object: { uuid: "u", host_id: "h", topic: "t" } } });
res = await fetch(`${base}/api/webhooks/zoom`, { method: "POST", body: raw, headers: zoomHeaders(raw, undefined, "wrong") });
check("zoom event with wrong signature -> 401", res.status === 401);

res = await fetch(`${base}/api/webhooks/zoom`, { method: "POST", body: raw, headers: zoomHeaders(raw, String(Math.floor(Date.now() / 1000) - 3600)) });
check("zoom event with stale timestamp -> 401", res.status === 401);

res = await fetch(`${base}/api/webhooks/zoom`, { method: "POST", body: raw, headers: { "content-type": "application/json" } });
check("zoom event with no signature -> 401", res.status === 401);

// --- Slack webhook ---
const slackHeaders = (rawBody: string, ts = String(Math.floor(Date.now() / 1000)), key = "slacksecret") => ({
  "content-type": "application/json",
  "x-slack-request-timestamp": ts,
  "x-slack-signature": `v0=${hmac(key, `v0:${ts}:${rawBody}`)}`,
});
raw = JSON.stringify({ type: "url_verification", challenge: "xyz" });
res = await fetch(`${base}/api/webhooks/slack`, { method: "POST", body: raw, headers: slackHeaders(raw) });
json = await res.json();
check("slack url_verification returns challenge", res.status === 200 && json.challenge === "xyz");

res = await fetch(`${base}/api/webhooks/slack`, { method: "POST", body: raw, headers: slackHeaders(raw, undefined, "wrong") });
check("slack wrong signature -> 401", res.status === 401);

res = await fetch(`${base}/api/webhooks/slack`, { method: "POST", body: raw, headers: slackHeaders(raw, String(Math.floor(Date.now() / 1000) - 3600)) });
check("slack stale timestamp -> 401", res.status === 401);

// --- authed routes refuse anonymous callers ---
for (const [method, path] of [
  ["GET", "/api/integrations"],
  ["GET", "/api/integrations/zoom/connect"],
  ["GET", "/api/integrations/zoom/recordings"],
  ["POST", "/api/notes"],
  ["POST", "/api/notes/upload-url"],
  ["DELETE", "/api/integrations/zoom"],
] as const) {
  res = await fetch(`${base}${path}`, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
  check(`${method} ${path} without login -> 401`, res.status === 401);
}

res = await fetch(`${base}/api/integrations/bogus/connect`);
check("unknown provider -> 404", res.status === 404);

console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
