import { MongoClient, type Db } from 'mongodb';
import { env } from './env.js';

let client: MongoClient | null = null;
let database: Db | null = null;

/**
 * Opens the MongoDB connection once and reuses it for every request.
 */
export async function connectDatabase(): Promise<Db> {
  if (database) return database;

  client = new MongoClient(env.MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10_000,
  });

  await client.connect();
  database = client.db(env.MONGODB_DB_NAME);
  return database;
}

export function getDatabase(): Db {
  if (!database) {
    throw new Error('Database connection has not been initialised.');
  }
  return database;
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await getDatabase().command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (client) {
    await client.close();
  }
  client = null;
  database = null;
}
