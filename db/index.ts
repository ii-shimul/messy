import { Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

export type DbClient = NeonDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  neonPool?: Pool;
  drizzleDb?: DbClient;
};

export function getDb(): DbClient {
  if (!globalForDb.drizzleDb) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }
    const pool =
      globalForDb.neonPool ??
      new Pool({
        connectionString,
        max: 10,
        idleTimeoutMillis: 20_000,
      });
    globalForDb.neonPool = pool;
    globalForDb.drizzleDb = drizzle(pool, { schema });
  }
  return globalForDb.drizzleDb;
}

export const db: DbClient = new Proxy({} as DbClient, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
