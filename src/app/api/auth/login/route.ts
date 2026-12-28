import { NextResponse } from "next/server";
import { adminExists, sessionToken, verifyAdmin } from "@/server/auth";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";

export async function POST(req: Request) {
  const limited = await rateLimitDistributed(clientKey(req, "admin-login"), 10, 15 * 60 * 1000);
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many sign-in attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } },
    );
  }

  try {
    if (!(await adminExists())) {
      return NextResponse.json(
        { ok: false, error: "Admin setup required", setupRequired: true },
        { status: 428 },
      );
    }
    const body = await req.json();
    if (!(await verifyAdmin(body?.email, body?.password))) {
      return NextResponse.json({ ok: false, error: "Invalid email or password" }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set("veloura_admin", sessionToken(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    return response;
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to sign in" }, { status: 400 });
  }
}
