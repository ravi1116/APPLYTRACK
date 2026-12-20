import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
export async function temporaryDatabase() {
  const mongo = await MongoMemoryServer.create({
    instance: { args: process.platform === "win32" ? [] : ["--nounixsocket"] },
    binary: { version: "7.0.24" },
  });
  await mongoose.connect(mongo.getUri());
  return async () => {
    await mongoose.disconnect();
    await mongo.stop();
  };
}
