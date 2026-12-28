import { restaurantService } from "@/server/services/restaurantService";import { fail,ok } from "@/server/http";import { requireAdminApi } from "@/server/auth";
export async function GET(){const u=await requireAdminApi();if(u)return u;try{return ok((await restaurantService.snapshot()).settings)}catch(e){return fail(e,500)}}
export async function PATCH(req:Request){const u=await requireAdminApi(req);if(u)return u;try{return ok(await restaurantService.saveSettings(await req.json()))}catch(e){return fail(e)}}
