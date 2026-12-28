const deprecated = () =>
  Response.json(
    {
      ok: false,
      error:
        "This endpoint has been replaced. Use /api/floor-events.",
    },
    { status: 410 },
  );

export async function GET() {
  return deprecated();
}

export async function POST() {
  return deprecated();
}