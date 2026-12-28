import { NextResponse } from "next/server";import { adminProfile,requireAdminApi } from "@/server/auth";
export async function GET(){const unauthorized=await requireAdminApi();if(unauthorized)return unauthorized;return NextResponse.json({ok:true,data:await adminProfile()})}
