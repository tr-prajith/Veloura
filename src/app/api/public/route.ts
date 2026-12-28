import { restaurantService } from "@/server/services/restaurantService";
import { fail, ok } from "@/server/http";

export async function GET() {
  try {
    const db = await restaurantService.snapshot();
    return ok({
      menu: (db.menu ?? []).filter((x) => x.available),
      spaces: (db.spaces ?? []).filter((x) => x.active).sort((a, b) => a.order - b.order),
      tables: (db.tables ?? []).filter((x) => x.active),
      settings: db.settings,
    });
  } catch (error) {
    return fail(error, 500);
  }
}
