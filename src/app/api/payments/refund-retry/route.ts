import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { retryPendingRefunds } from "@/server/payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validSecret(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  return (
    a.length === b.length &&
    timingSafeEqual(a, b)
  );
}

export async function POST(request: Request) {
  const secret = process.env.REFUND_RETRY_SECRET;

  if (!secret || secret.length < 32) {
    return NextResponse.json(
      { ok: false, error: "Refund retry is not configured." },
      { status: 503 },
    );
  }

  const authorization = request.headers.get("authorization") || "";

  if (
    !authorization.startsWith("Bearer ") ||
    !validSecret(authorization.slice(7), secret)
  ) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  try {
    const result = await retryPendingRefunds();

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("Refund retry job failed:", error);

    return NextResponse.json(
      { ok: false, error: "Refund retry failed." },
      { status: 500 },
    );
  }
}
