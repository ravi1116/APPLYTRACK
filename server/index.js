import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./api.js";

const app = createApp(process.env.JWT_SECRET);
const port = Number(process.env.PORT || 3000);
const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!uri) throw Error("Set MONGODB_URI in the root .env file.");
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 6000 });
} catch {
  console.error(
    "MongoDB connection failed. Check your URI, database user and network access.",
  );
  process.exit(1);
}
const server = app.listen(port, () =>
  console.log("ApplyTrack running at http://localhost:" + port),
);
function shutdown() {
  server.close(async () => {
    await mongoose.disconnect();
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
