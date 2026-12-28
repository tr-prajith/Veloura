import { createHash } from "crypto";
import { requireAdminApi } from "@/server/auth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
export async function POST(req: Request) {
  const unauthorized = await requireAdminApi(req); if (unauthorized) return unauthorized;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !key || !secret) return NextResponse.json({ok:false,error:"Image storage is not configured. Add Cloudinary credentials in the server environment."},{status:503});
  try {
    const body = await req.formData();
    const file = body.get("image");
    if (!(file instanceof File) || !allowed.has(file.type) || file.size > 5_000_000 || file.size === 0)
      return NextResponse.json({ok:false,error:"Choose a JPG, PNG, WebP or AVIF image under 5 MB."},{status:400});
    const bytes = Buffer.from(await file.arrayBuffer());
    const signature = bytes.toString("hex",0,12);
    if (!(signature.startsWith("ffd8ff") || signature.startsWith("89504e470d0a1a0a") || signature.startsWith("52494646") || signature.startsWith("000000") || signature.startsWith("0000001c")))
      return NextResponse.json({ok:false,error:"Invalid image content."},{status:400});
    const timestamp = Math.floor(Date.now()/1000).toString();
    const folder = "veloura/menu";
    const signed = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest("hex");
    const upload = new FormData();
    upload.set("file",new Blob([new Uint8Array(bytes)],{type:file.type}),"dish-image");
    upload.set("api_key",key);upload.set("timestamp",timestamp);upload.set("folder",folder);upload.set("signature",signed);
    const result = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`,{method:"POST",body:upload});
    const json = await result.json().catch(()=>({}));
    if(!result.ok||typeof json.secure_url!=="string")throw new Error("Image upload failed. Verify your Cloudinary credentials.");
    return NextResponse.json({ok:true,data:{url:json.secure_url}});
  } catch(e) {return NextResponse.json({ok:false,error:e instanceof Error?e.message:"Upload failed"},{status:502});}
}
