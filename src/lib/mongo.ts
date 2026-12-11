import { MongoClient, Db } from "mongodb";
import { getMockDb } from "./mock-mongo";

declare global {
  // eslint-disable-next-line no-var
  var __bhbMongo: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var __bhbMongoWarned: boolean | undefined;
}

function buildUri(): string | null {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  const u = process.env.MONGODB_USER || process.env.MONGODB_USERNAME;
  const p = process.env.MONGODB_PASSWORD;
  const h = process.env.MONGODB_HOST;
  if (!u || !p || !h) return null;
  return `mongodb+srv://${encodeURIComponent(u)}:${encodeURIComponent(p)}@${h}/?retryWrites=true&w=majority&appName=bhb-stats-web`;
}

export async function getDb(): Promise<Db> {
  const uri = buildUri();
  if (!uri) {
    if (!global.__bhbMongoWarned) {
      global.__bhbMongoWarned = true;
      console.warn("[AI Studio] MongoDB not configured — using in-memory mock database");
    }
    return getMockDb();
  }

  try {
    if (!global.__bhbMongo) {
      const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 3000 });
      global.__bhbMongo = client.connect().catch((e) => {
        global.__bhbMongo = undefined; // permet une nouvelle tentative à la requête suivante
        throw e;
      });
    }
    const client = await global.__bhbMongo;
    return client.db(process.env.MONGODB_DB || "bhb_handball");
  } catch (err) {
    if (!global.__bhbMongoWarned) {
      global.__bhbMongoWarned = true;
      console.warn("[AI Studio] MongoDB not connected — using in-memory mock database:", (err as Error)?.message);
    }
    return getMockDb();
  }
}
