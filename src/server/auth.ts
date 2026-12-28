import { createHmac, timingSafeEqual, randomBytes, scryptSync } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { mongoDatabase } from "@/server/repositories/jsonRepository";

const adminPath = path.join(process.cwd(), "data", "admin.json");
const secret = () => process.env.ADMIN_SESSION_SECRET || "";
const b64 = (value:string) => Buffer.from(value).toString("base64url");
const unb64 = (value:string) => Buffer.from(value,"base64url").toString("utf8");

export function sessionToken(expiresAt = Date.now() + 8 * 60 * 60 * 1000){
  if(!secret()) throw new Error("ADMIN_SESSION_SECRET is required.");
  const payload=b64(JSON.stringify({role:"admin",exp:expiresAt}));
  const sig=createHmac("sha256",secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
export function validToken(value?:string){
  if(!value||!secret()) return false;
  const [payload,sig]=value.split("."); if(!payload||!sig)return false;
  const expected=createHmac("sha256",secret()).update(payload).digest("base64url");
  try{
    if(!timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return false;
    const parsed=JSON.parse(unb64(payload));
    return parsed.role==="admin"&&Number(parsed.exp)>Date.now();
  }catch{return false}
}
export async function requireAdminApi(req?:Request){
  if(req&&!["GET","HEAD","OPTIONS"].includes(req.method)){
    const origin=req.headers.get("origin");
    if(origin&&new URL(origin).host!==new URL(req.url).host)return NextResponse.json({ok:false,error:"Invalid request origin"},{status:403});
  }
  const token=(await cookies()).get("veloura_admin")?.value;
  return validToken(token)?null:NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
}
async function getAdmin(){
  if(process.env.DATABASE_URL){const db=await mongoDatabase();return await db.collection("admins").findOne({_id:"owner"});}
  if(process.env.NODE_ENV==="production")throw new Error("DATABASE_URL is required in production.");
  try{return JSON.parse(await fs.readFile(adminPath,"utf8"))}catch(e:any){if(e?.code==="ENOENT")return null;throw e;}
}
export async function adminExists(){const a=await getAdmin();return Boolean(a?.email&&a?.passwordHash&&a?.salt)}
export async function createAdmin(input:{name:string;email:string;password:string}){
  if(await adminExists())throw new Error("Admin setup is already complete.");
  const name=input.name?.trim(),email=input.email?.trim().toLowerCase(),password=input.password||"";
  if(!name||!/^\S+@\S+\.\S+$/.test(email))throw new Error("Enter a valid name and email.");
  if(password.length<10)throw new Error("Password must contain at least 10 characters.");
  const salt=randomBytes(16).toString("hex"); const passwordHash=scryptSync(password,salt,64).toString("hex");
  const record={name,email,salt,passwordHash,createdAt:new Date().toISOString()};
  if(process.env.DATABASE_URL){const db=await mongoDatabase();await db.collection("admins").insertOne({_id:"owner",...record});}
  else await fs.writeFile(adminPath,JSON.stringify(record,null,2),{flag:"wx"});
  return {name,email};
}
export async function verifyAdmin(email:string,password:string){
  try{const a=await getAdmin();if(!a)return false;const hash=scryptSync(password||"",a.salt,64);return String(email||"").trim().toLowerCase()===a.email&&timingSafeEqual(hash,Buffer.from(a.passwordHash,"hex"))}catch{return false}
}
export async function adminProfile(){try{const a=await getAdmin();return a?{name:a.name,email:a.email}:null}catch{return null}}
