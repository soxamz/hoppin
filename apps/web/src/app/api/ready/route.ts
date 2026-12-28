import { sql } from "@hoppin/db";
import { connection } from "next/server";
import { services } from "@/server/services";
export async function GET() {
  await connection();
  try {
    const { db, ml, storage, cache } = services();
    const [, ready, , redis] = await Promise.all([
      db.execute(sql`select id from rooms limit 0`),
      ml.GET("/ready"),
      storage.ready(),
      cache.ping(),
    ]);
    if (ready.data?.status === "ready" && redis === "PONG")
      return Response.json({ status: "ready" });
  } catch {
    // Keep private connection details out of this public probe.
  }
  return Response.json({ status: "unavailable" }, { status: 503 });
}
