import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/supabase/config";

function redirectWithParam(
  origin: string,
  key: "auth_error" | "auth_notice",
  value: string
) {
  const url = new URL("/", origin);
  url.searchParams.set(key, value);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const providerError =
    searchParams.get("error_description") || searchParams.get("error");
  const next = searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") ? next : "/";

  if (providerError) {
    console.error("Supabase auth callback provider error:", providerError);
    return redirectWithParam(origin, "auth_error", providerError);
  }

  const config = getSupabaseConfig();
  if (!config) {
    return redirectWithParam(
      origin,
      "auth_error",
      "Supabase environment variables are not configured."
    );
  }

  // Create the redirect response FIRST so Supabase SSR cookies attach directly to it
  const successResponse = NextResponse.redirect(new URL(safeNext, origin));

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          successResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // 1. PKCE OAuth or PKCE Email Confirmation flow (?code=...)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return successResponse;
    }

    console.error("Supabase exchangeCodeForSession failed:", error.message);

    // Cross-browser email confirmation: Supabase already verified the email before redirecting,
    // but the PKCE code_verifier cookie only exists in the original browser tab.
    if (error.message.toLowerCase().includes("code verifier")) {
      return redirectWithParam(origin, "auth_notice", "email_verified");
    }

    return redirectWithParam(origin, "auth_error", error.message);
  }

  // 2. Email OTP / Magic Link / Signup confirmation flow (?token_hash=...&type=...)
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (!error) {
      return successResponse;
    }

    console.error("Supabase verifyOtp failed:", error.message);
    return redirectWithParam(origin, "auth_error", error.message);
  }

  return redirectWithParam(
    origin,
    "auth_error",
    "Missing authorization code in callback URL."
  );
}
