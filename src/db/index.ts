import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Database = LibSQLDatabase<typeof schema>;

export function createDbForUrl(url: string, authToken?: string): {
  client: Client;
  db: Database;
} {
  const client = createClient({
    url,
    authToken: authToken || undefined,
  });
  const db = drizzle(client, { schema });
  return { client, db };
}

const globalForDb = globalThis as unknown as {
  __artaClient?: Client;
  __artaDb?: Database;
};

const url = process.env.TURSO_DATABASE_URL || "file:./local.db";
const authToken = process.env.TURSO_AUTH_TOKEN;

const instance =
  globalForDb.__artaClient && globalForDb.__artaDb
    ? { client: globalForDb.__artaClient, db: globalForDb.__artaDb }
    : createDbForUrl(url, authToken);

if (process.env.NODE_ENV !== "production") {
  globalForDb.__artaClient = instance.client;
  globalForDb.__artaDb = instance.db;
}

export const client = instance.client;
export const db = instance.db;
