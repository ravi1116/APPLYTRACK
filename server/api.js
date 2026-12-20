import { health } from "./health.js";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { User, Application } from "./models.js";

const derive = promisify(scrypt);
const fail = (res, status, error) => res.status(status).json({ error });

export function createApp(secret) {
  if (!secret || secret.length < 32)
    throw Error("Set JWT_SECRET to at least 32 random characters");
  const app = express();
  app.use(express.json({ limit: "32kb" }), cookieParser());
  const api = express.Router();
  app.use("/api", api);
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.get("Sec-Fetch-Site") === "cross-site")
      return fail(res, 403, "Cross-site request blocked");
    next();
  });
  api.get("/health", health);
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  };
  api.post(
    ["/register", "/login"],
    rateLimit({
      windowMs: 600000,
      limit: 30,
      message: { error: "Too many attempts. Try again in ten minutes." },
    }),
    async (req, res) => {
      const { email: input, password } = req.body || {};
      const email = typeof input === "string" ? input.trim().toLowerCase() : "";
      if (
        !/^\S+@[^@\s]+\.\S+$/.test(email) ||
        email.length > 254 ||
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128
      )
        return fail(
          res,
          400,
          "Use a valid email and an 8–128 character password.",
        );
      let user;
      if (req.path === "/register") {
        const salt = randomBytes(16).toString("hex");
        const hash = await derive(password, salt, 64);
        user = await User.create({
          email,
          passwordHash: salt + ":" + hash.toString("hex"),
        });
      } else {
        user = await User.findOne({ email });
        const [salt, hash] = user?.passwordHash.split(":") || ["missing", ""];
        const attempt = await derive(password, salt, 64);
        if (!user || !timingSafeEqual(attempt, Buffer.from(hash, "hex")))
          return fail(res, 401, "Email or password is incorrect.");
      }
      const token = jwt.sign({ sub: user.id, email }, secret, {
        expiresIn: "8h",
      });
      res
        .cookie("session", token, { ...cookie, maxAge: 28800000 })
        .json({ email });
    },
  );
  api.post("/logout", (_, res) =>
    res.clearCookie("session", cookie).sendStatus(204),
  );
  api.use((req, res, next) => {
    try {
      req.account = jwt.verify(req.cookies.session, secret, {
        algorithms: ["HS256"],
      });
    } catch {
      return fail(res, 401, "Please sign in again.");
    }
    next();
  });
  api.get("/me", (req, res) => res.json({ email: req.account.email }));
  api.get("/applications", async (req, res) => {
    res.json(
      await Application.find({ owner: req.account.sub }).sort({
        applied: -1,
        createdAt: -1,
      }),
    );
  });
  // Scope every ID lookup to the authenticated owner, including writes.
  api.param("id", async (req, res, next, id) => {
    if (/^[a-f\d]{24}$/i.test(id))
      req.record = await Application.findOne({
        _id: id,
        owner: req.account.sub,
      });
    if (!req.record) return fail(res, 404, "Application not found.");
    next();
  });
  api.delete("/applications/:id", async (req, res) => {
    await req.record.deleteOne();
    res.sendStatus(204);
  });
  async function save(req, res) {
    const {
      company,
      role,
      stage,
      applied,
      ctc = null,
      notes = "",
      interview = null,
    } = req.body || {};
    if (
      ![company, role, stage, applied, notes].every(
        (v) => typeof v === "string",
      ) ||
      (ctc !== null && !Number.isFinite(ctc))
    )
      return fail(res, 400, "Check required fields and salary.");
    if (
      interview !== null &&
      (stage !== "Interview" ||
        typeof interview !== "string" ||
        !Number.isFinite(Date.parse(interview)) ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(interview) ||
        !new Date(interview).toISOString().startsWith(interview.slice(0, 19)))
    )
      return fail(
        res,
        400,
        "Choose a valid interview time for the Interview stage.",
      );
    const record = req.record || new Application({ owner: req.account.sub });
    record.set({ company, role, stage, applied, ctc, notes, interview });
    await record.save();
    res.status(req.record ? 200 : 201).json(record);
  }
  api.post("/applications", save);
  api.put("/applications/:id", save);
  api.use((_, res) => fail(res, 404, "Unknown endpoint."));
  app.use((err, req, res, next) => {
    if (err.code === 11000)
      return fail(res, 409, "Email already registered. Try signing in.");
    if (err.name === "ValidationError")
      return fail(
        res,
        400,
        "Check company, role, stage, date, salary and notes.",
      );
    if (err.status === 400 || err.status === 413)
      return fail(res, err.status, "Invalid or oversized request.");
    console.error(err.name);
    fail(res, 500, "Could not complete request. Please retry.");
  });
  app.use(express.static("dist"));
  return app;
}
