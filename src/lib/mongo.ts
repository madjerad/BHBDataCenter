import { MongoClient, Db } from "mongodb";

declare global {
  // eslint-disable-next-line no-var
  var __bhbMongo: Promise<MongoClient> | undefined;
}

function buildUri(): string {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  const { MONGODB_USER: u, MONGODB_PASSWORD: p, MONGODB_HOST: h } = process.env;
  if (!u || !p || !h) {
    throw new Error(
      "Configuration MongoDB manquante : définissez MONGODB_USER, MONGODB_PASSWORD, MONGODB_HOST (ou MONGODB_URI)."
    );
  }
  return `mongodb+srv://${encodeURIComponent(u)}:${encodeURIComponent(p)}@${h}/?retryWrites=true&w=majority&appName=bhb-stats-web`;
}

export async function getDb(): Promise<Db> {
  if (!global.__bhbMongo) {
    const client = new MongoClient(buildUri(), { maxPoolSize: 5, serverSelectionTimeoutMS: 10000 });
    global.__bhbMongo = client.connect().catch((e) => {
      global.__bhbMongo = undefined; // permet une nouvelle tentative à la requête suivante
      throw e;
    });
  }
  const client = await global.__bhbMongo;
  return client.db(process.env.MONGODB_DB || "bhb_handball");
}
