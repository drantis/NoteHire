import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/server-supabase";
import { authorizeUrl, isProvider, oauthConfig } from "@/lib/integrations";
import { signState } from "@/lib/crypto";

/** The browser calls this with its session token, then navigates to the returned URL. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  if (!isProvider(provider)) return NextResponse.json({ error: "Unknown provider" }, { status: 404 });

  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  if (!oauthConfig(provider)) {
    return NextResponse.json({ error: "not_configured" }, { status: 501 });
  }
  return NextResponse.json({ url: authorizeUrl(provider, signState(user.id, provider)) });
}
