import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import app from "./app.js";

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("❌ Missing MONGODB_URI environment variable");
  process.exit(1);
}

let server;

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("MongoDB connected ✅");
    server = app.listen(PORT, () => {
      console.log(`🚀 Server at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("❌ MongoDB error: ", err);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start();
