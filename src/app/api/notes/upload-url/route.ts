import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { adminClient, getUser } from "@/lib/server-supabase";

/**
 * Step 1 of the large-file flow. The browser uploads straight to Supabase Storage with the
 * returned token, so recordings are not limited by Vercel's 4.5MB request body cap.
 */
export async function POST(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const { filename } = (await req.json().catch(() => ({}))) as { filename?: string };
  const safe = (filename ?? "recording").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const path = `${user.id}/${randomUUID()}-${safe}`;

  const { data, error } = await adminClient()
    .storage.from("recordings")
    .createSignedUploadUrl(path);
  if (error || !data) {
    return NextResponse.json({ error: error?.message ?? "Could not start upload" }, { status: 500 });
  }
  return NextResponse.json({ path, token: data.token });
}
