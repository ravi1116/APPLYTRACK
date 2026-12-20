import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "./api.js";
import { temporaryDatabase } from "./temporary.js";
import { Application, User } from "./models.js";

const app = createApp("test-only".repeat(5));
const path = "/api/applications";
const creds = { email: "alex@example.test", password: "test-password" };
const data = {
  company: "Orbit",
  role: "Developer",
  stage: "Applied",
  applied: "2026-12-01",
};
let close;
before(async () => {
  close = await temporaryDatabase();
  await User.init();
});
after(async () => {
  await close?.();
});
async function register(email) {
  const client = request.agent(app);
  await client
    .post("/api/register")
    .send({ ...creds, email })
    .expect(200);
  return client;
}
test("account validation, duplicate, logout and login", async () => {
  const client = await register(creds.email);
  await client.post("/api/register").send(creds).expect(409);
  await client.post("/api/logout").expect(204);
  await client.get(path).expect(401);
  await client
    .post("/api/register")
    .send({ ...creds, password: "123" })
    .expect(400);
  await client
    .post("/api/login")
    .send({ ...creds, password: "wrong-pass" })
    .expect(401);
  await client.post("/api/login").send(creds).expect(200);
  assert.equal((await client.get("/api/me")).body.email, creds.email);
});
test("create, schedule interview, persist changes and delete", async () => {
  const client = await register("first@example.test");
  const { body } = await client.post(path).send(data).expect(201);
  const url = path + "/" + body._id;
  await client
    .put(url)
    .send({
      ...data,
      stage: "Interview",
      notes: "Prepare SQL",
      interview: "2026-12-21T04:00:00Z",
    })
    .expect(200);
  assert.equal((await Application.findById(body._id)).notes, "Prepare SQL");
  assert.equal((await client.get(path)).body[0].stage, "Interview");
  await client.delete(url).expect(204);
  assert.equal(await Application.findById(body._id), null);
  await client.delete(url).expect(404);
});
test("private records resist owner override and cross-account changes", async () => {
  const a = await register("a@example.test"),
    b = await register("b@example.test");
  const { body } = await a
    .post(path)
    .send({ ...data, owner: "spoof" })
    .expect(201);
  assert.deepEqual((await b.get(path)).body, []);
  await b
    .put(path + "/" + body._id)
    .send(data)
    .expect(404);
  await b.delete(path + "/" + body._id).expect(404);
  assert.equal((await a.get(path)).body.length, 1);
});
test("malformed fields and impossible dates are rejected before storage", async () => {
  const client = await register("bad@example.test");
  for (const change of [
    { stage: "Unknown" },
    { ctc: -1 },
    { company: " " },
    { role: {} },
    { applied: "2026-02-30" },
    { interview: "invalid" },
    { notes: "x".repeat(3001) },
  ])
    await client
      .post(path)
      .send({ ...data, ...change })
      .expect(400);
  assert.deepEqual((await client.get(path)).body, []);
});

test("health reports database readiness without exposing configuration", async () => {
  const { body } = await request(app).get("/api/health").expect(200);
  assert.equal(body.database, "connected");
  assert.deepEqual(Object.keys(body).sort(), [
    "database",
    "status",
    "timestamp",
    "uptime",
  ]);
});
test("rejects impossible interview times and clears a reminder after offer", async () => {
  const client = await register("calendar@example.test");
  const row = { ...data, stage: "Interview" };
  await client
    .post(path)
    .send({ ...row, interview: "2027-02-30T10:00:00Z" })
    .expect(400);
  const { body } = await client
    .post(path)
    .send({ ...row, interview: "2027-02-20T10:00:00Z" })
    .expect(201);
  await client
    .put(path + "/" + body._id)
    .send({ ...data, stage: "Offer" })
    .expect(200);
  assert.equal((await Application.findById(body._id)).interview, null);
});
test("malformed JSON and unknown routes return JSON errors", async () => {
  const client = await register("errors@example.test");
  await client
    .post(path)
    .type("json")
    .send("{")
    .expect(400)
    .expect("Content-Type", /json/);
  await client.get("/api/unknown").expect(404).expect("Content-Type", /json/);
});
