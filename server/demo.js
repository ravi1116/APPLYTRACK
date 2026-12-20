import { randomBytes } from "node:crypto";
import request from "supertest";
import { createApp } from "./api.js";
import { temporaryDatabase } from "./temporary.js";
const close = await temporaryDatabase();
const app = createApp(randomBytes(32).toString("hex"));
const seed = request.agent(app);
await seed
  .post("/api/register")
  .send({ email: "demo@example.com", password: "applytrack" })
  .expect(200);
const rows = [
  ["Orbit", "Frontend Developer", "Interview", 8, 1],
  ["Pixelworks", "Software Engineer", "Applied", 9],
  ["Forma", "Product Engineer", "Assessment", 7.5],
  ["Northstar", "Cloud Intern", "Interview", 6, 3],
  ["Vertex", "Backend Developer", "Offer", 10],
  ["Layers", "React Developer", "Applied", 7],
  ["Beacon", "QA Engineer", "Rejected", 5],
  ["Atlas", "Data Analyst", "Applied", 8],
  ["Circuit", "Software Intern", "Assessment", 6],
  ["Nimbus", "DevOps Engineer", "Interview", 9, 6],
  ["Folio", "UI Developer", "Applied", 7],
  ["Relay", "Graduate Engineer", "Rejected", 6],
];
for (const [i, [company, role, stage, ctc, days]] of rows.entries()) {
  const date = new Date();
  date.setDate(date.getDate() + (days || 0));
  date.setUTCHours(4 + (i % 6), 30, 0, 0);
  await seed
    .post("/api/applications")
    .send({
      company,
      role,
      stage,
      ctc,
      applied: new Date(Date.now() - (i + 1) * 86400000)
        .toISOString()
        .slice(0, 10),
      interview: days ? date.toISOString() : null,
      notes: days
        ? "Review project architecture and prepare questions for the team."
        : "",
    })
    .expect(201);
}
const server = app.listen(3000, "127.0.0.1", () =>
  console.log(
    "Temporary demo at http://127.0.0.1:3000 • demo@example.com / applytrack",
  ),
);
process.once("SIGINT", async () => {
  server.close();
  await close();
});
