import { NextRequest, NextResponse } from "next/server";
import { adminClient, getUser } from "@/lib/server-supabase";
import { oauthConfig, PROVIDERS } from "@/lib/integrations";

/** Which providers this deployment supports, and which ones this user has connected. */
export async function GET(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const { data } = await adminClient()
    .from("integrations")
    .select("provider, display_name, meta")
    .eq("user_id", user.id);

  const connected = new Map(
    (data ?? []).map((r) => [
      r.provider as string,
      { displayName: r.display_name as string, channel: (r.meta as Record<string, string>)?.channel },
    ])
  );

  return NextResponse.json({
    integrations: PROVIDERS.map((provider) => ({
      provider,
      configured: oauthConfig(provider) !== null,
      connected: connected.has(provider),
      displayName: connected.get(provider)?.displayName ?? null,
      channel: connected.get(provider)?.channel ?? null,
    })),
  });
}
