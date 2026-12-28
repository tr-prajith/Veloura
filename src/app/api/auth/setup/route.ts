import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { adminExists, createAdmin } from "@/server/auth";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";

function validSetupKey(value: unknown) {
  const expected = process.env.ADMIN_SETUP_KEY;
  if (!expected || typeof value !== "string") return false;
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    data: {
      setupRequired: !(await adminExists()),
      setupKeyConfigured: Boolean(process.env.ADMIN_SETUP_KEY),
    },
  });
}

export async function POST(req: Request) {
  const limited = await rateLimitDistributed(clientKey(req, "admin-setup"), 5, 15 * 60 * 1000);
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many setup attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } },
    );
  }
  try {
    if (await adminExists()) {
      return NextResponse.json(
        { ok: false, error: "Admin setup is already complete." },
        { status: 409 },
      );
    }
    if (!process.env.ADMIN_SETUP_KEY) {
      return NextResponse.json(
        { ok: false, error: "ADMIN_SETUP_KEY is not configured on the server." },
        { status: 503 },
      );
    }
    const body = await req.json();
    if (!validSetupKey(body?.setupKey)) {
      return NextResponse.json({ ok: false, error: "Invalid setup key." }, { status: 401 });
    }
    const admin = await createAdmin({
      name: body?.name,
      email: body?.email,
      password: body?.password,
    });
    return NextResponse.json({ ok: true, data: admin }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Setup failed" },
      { status: 400 },
    );
  }
}
