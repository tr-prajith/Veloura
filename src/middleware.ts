import { NextRequest,NextResponse } from "next/server";
async function valid(req:NextRequest){
  const secret=process.env.ADMIN_SESSION_SECRET;if(!secret)return false;
  const token=req.cookies.get("veloura_admin")?.value;if(!token)return false;
  const [payload,sig]=token.split(".");if(!payload||!sig)return false;
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const raw=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
  const expected=btoa(String.fromCharCode(...new Uint8Array(raw))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
  if(sig!==expected)return false;
  try{const normalized=payload.replace(/-/g,"+").replace(/_/g,"/");const parsed=JSON.parse(atob(normalized));return parsed.role==="admin"&&Number(parsed.exp)>Date.now()}catch{return false}
}
export async function middleware(req:NextRequest){
  if(req.nextUrl.pathname==="/admin/login"||req.nextUrl.pathname==="/admin/setup")return NextResponse.next();
  if(!(await valid(req)))return NextResponse.redirect(new URL("/admin/login",req.url));
  return NextResponse.next();
}
export const config={matcher:["/admin/:path*"]};
