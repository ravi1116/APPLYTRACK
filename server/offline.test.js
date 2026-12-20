import { test } from "node:test";
import request from "supertest";
import { createApp } from "./api.js";

test("health returns 503 before MongoDB connects", async () => {
  await request(createApp("offline-test".repeat(4)))
    .get("/api/health")
    .expect(503)
    .expect(/disconnected/);
});
