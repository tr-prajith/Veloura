import { restaurantService } from "@/server/services/restaurantService";import { fail,ok } from "@/server/http";import { requireAdminApi } from "@/server/auth";
export async function GET(){const u=await requireAdminApi();if(u)return u;try{return ok((await restaurantService.snapshot()).tables)}catch(e){return fail(e,500)}}
export async function POST(req:Request){const u=await requireAdminApi(req);if(u)return u;try{return ok(await restaurantService.saveTable(await req.json()),201)}catch(e){return fail(e)}}
