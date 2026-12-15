import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { ConfigurationError } from "@/lib/server/errors";
import * as schema from "./schema";

let database: PostgresJsDatabase<typeof schema> | null = null;

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (database) return database;

  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new ConfigurationError(
      "Remote storage is not configured. Set DATABASE_URL on the server.",
      "DATABASE_URL_MISSING",
    );
  }

  const client = postgres(url, { max: 10, prepare: false });
  database = drizzle(client, { schema });
  return database;
}
