import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/server-supabase";
import { exchangeCode, isProvider, saveIntegration } from "@/lib/integrations";
import { verifyState } from "@/lib/crypto";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  const back = (q: string) => NextResponse.redirect(`${appUrl()}/app?${q}`);

  if (!isProvider(provider)) return back("error=unknown_provider");

  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return back(`error=${encodeURIComponent(sp.get("error")!)}`);

  const code = sp.get("code");
  const state = verifyState(sp.get("state") ?? "", provider);
  if (!code || !state) return back("error=invalid_state");

  try {
    const tokens = await exchangeCode(provider, code);
    await saveIntegration(state.userId, provider, tokens);
    return back(`connected=${provider}`);
  } catch (e) {
    console.error(`${provider} callback failed`, e);
    return back("error=connect_failed");
  }
}
