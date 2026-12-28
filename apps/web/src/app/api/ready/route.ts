import { sql } from "@hoppin/db";
import { connection } from "next/server";
import { services } from "@/server/services";
export async function GET() {
  await connection();
  try {
    const { db, cache, ml, storage } = services();
    const [, , ready] = await Promise.all([
      db.execute(sql`select id from rooms limit 0`),
      cache.ping(),
      ml.GET("/ready"),
      storage.ready(),
    ]);
    if (ready.data?.status === "ready")
      return Response.json({ status: "ready" });
  } catch {
    // Keep private connection details out of this public probe.
  }
  return Response.json({ status: "unavailable" }, { status: 503 });
}
