import { promises as fs } from "fs";
import path from "path";
import type { Database } from "@/types/domain";

// The JSON adapter is only for local development. Hosted deployments MUST use MongoDB.
const dbPath = path.join(process.cwd(), "data", "database.json");
let writeQueue = Promise.resolve();
let mongoClientPromise: Promise<any> | undefined;

export async function mongoDatabase(): Promise<any> {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("DATABASE_URL is required for hosted MongoDB storage.");
  if (!mongoClientPromise) {
    mongoClientPromise = (async () => {
      // The mongodb package is a declared production dependency.
      const { MongoClient } = require("mongodb");
      const client = new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 });
      await client.connect();
      return client;
    })().catch((error) => { mongoClientPromise = undefined; throw error; });
  }
  const client = await mongoClientPromise;
  return client.db(process.env.DATABASE_NAME || "veloura");
}

function localAllowed() {
  if (process.env.DATABASE_URL) return false;
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production. Local JSON storage is not deployable.");
  return true;
}

async function initialData(): Promise<Database> {
  const raw = JSON.parse(await fs.readFile(dbPath, "utf8")) as Database;
  return { ...raw, reservations: [], otpChallenges: [] };
}

export async function readDatabase(): Promise<Database> {
  if (localAllowed()) return JSON.parse(await fs.readFile(dbPath, "utf8")) as Database;
  const db = await mongoDatabase();
  const collection = db.collection("restaurant_state");
  let doc = await collection.findOne({ _id: "restaurant" });
  if (!doc) {
    const seed = await initialData();
    try { await collection.insertOne({ _id: "restaurant", revision: 0, data: seed }); }
    catch (e: any) { if (e?.code !== 11000) throw e; }
    doc = await collection.findOne({ _id: "restaurant" });
  }
  if (!doc?.data) throw new Error("Restaurant database could not be initialized.");
  return doc.data as Database;
}

export async function updateDatabase<T>(mutate: (db: Database) => T | Promise<T>): Promise<T> {
  if (!localAllowed()) {
    const db = await mongoDatabase();
    const collection = db.collection("restaurant_state");
    await readDatabase();
    // Atomic optimistic locking: concurrent writers cannot overwrite one another.
    for (let attempt = 0; attempt < 12; attempt++) {
      const current = await collection.findOne({ _id: "restaurant" });
      if (!current) throw new Error("Restaurant state unavailable.");
      const copy = structuredClone(current.data) as Database;
      const result = await mutate(copy);
      const updated = await collection.updateOne(
        { _id: "restaurant", revision: current.revision },
        { $set: { data: copy }, $inc: { revision: 1 } },
      );
      if (updated.modifiedCount === 1) return result;
      await new Promise(resolve => setTimeout(resolve, Math.min(80, 5 * (attempt + 1))));
    }
    throw new Error("The restaurant is busy. Please retry your request.");
  }
  let result!: T;
  const operation = writeQueue.catch(() => undefined).then(async () => {
    const db = await readDatabase();
    result = await mutate(db);
    const temp = `${dbPath}.tmp`;
    await fs.writeFile(temp, JSON.stringify(db, null, 2));
    await fs.rename(temp, dbPath);
  });
  writeQueue = operation.catch(() => undefined);
  await operation;
  return result;
}
