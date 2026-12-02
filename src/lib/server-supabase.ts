import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

let admin: SupabaseClient | null = null;

/** Service-role client. Server only. Bypasses RLS, so every query must filter by user_id itself. */
export function adminClient(): SupabaseClient {
  if (admin) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_URL missing");
  }
  admin = createClient(url, key, { auth: { persistSession: false } });
  return admin;
}

/** Resolve the signed-in user from `Authorization: Bearer <supabase access token>`. */
export async function getUser(
  req: NextRequest
): Promise<{ id: string; email: string | undefined } | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email };
}

export function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000")
  ).replace(/\/$/, "");
}
