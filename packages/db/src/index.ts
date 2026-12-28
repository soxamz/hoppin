import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
export { schema };
export { and, eq, sql } from "drizzle-orm";

export function connect(url: string) {
  const client = postgres(url, { max: 5, prepare: false, connect_timeout: 5 });
  return drizzle(client, { schema });
}
