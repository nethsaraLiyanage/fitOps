import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { connectDb, disconnectDb } from "../config/db.js";
import { User } from "../models/index.js";
import { signToken } from "../services/token.service.js";

describe("roles and session validity", () => {
  let mongo: MongoMemoryServer;
  const app = createApp();
  let adminId: string;
  let staffId: string;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await connectDb(mongo.getUri());
  });

  afterAll(async () => {
    await disconnectDb();
    await mongo.stop();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    const admin = await User.create({ name: "Admin", email: "admin@fitops.lk", passwordHash: "x", role: "Administrator" });
    const staff = await User.create({ name: "Staff", email: "staff@fitops.lk", passwordHash: "x", role: "Staff" });
    adminId = String(admin._id);
    staffId = String(staff._id);
  });

  const bearer = (sub: string, role: string) => ({ Authorization: `Bearer ${signToken({ sub, role })}` });

  // Any well-formed id works: the role check runs before the handler looks anything up.
  const someId = "64b000000000000000000000";
  const adminOnly = [
    () => request(app).patch("/api/settings/gym").send({}),
    () => request(app).patch(`/api/members/${someId}/payments/2026-01`).send({}),
    () => request(app).patch(`/api/members/${someId}/biometric`).send({}),
    () => request(app).get("/api/reports/export/members.csv"),
    () => request(app).get("/api/reports/export/attendance.csv"),
    () => request(app).get("/api/reports/export/equipment.csv"),
  ];

  it("refuses Staff on administrator-only routes", async () => {
    for (const [i, call] of adminOnly.entries()) {
      const res = await call().set(bearer(staffId, "Staff"));
      expect(res.status, `admin-only route #${i}`).toBe(403);
    }
  });

  it("still lets Staff do front-desk work", async () => {
    expect((await request(app).get("/api/members").set(bearer(staffId, "Staff"))).status).toBe(200);
    expect((await request(app).get("/api/attendance/today").set(bearer(staffId, "Staff"))).status).toBe(200);
    expect((await request(app).get("/api/reports/summary").set(bearer(staffId, "Staff"))).status).toBe(200);
  });

  it("lets an Administrator through the same routes", async () => {
    const res = await request(app).get("/api/reports/export/members.csv").set(bearer(adminId, "Administrator"));
    expect(res.status).toBe(200);
  });

  it("takes the role from the database, not the token, so a demotion applies at once", async () => {
    const res = await request(app).get("/api/reports/export/members.csv").set(bearer(staffId, "Administrator"));
    expect(res.status).toBe(403);
  });

  it("rejects a valid token once its account is deleted", async () => {
    const headers = bearer(adminId, "Administrator");
    await User.deleteOne({ _id: adminId });

    expect((await request(app).get("/api/members").set(headers)).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set(headers)).status).toBe(401);
  });

  it("rejects a token whose subject isn't an id", async () => {
    const res = await request(app).get("/api/members").set(bearer("not-an-id", "Administrator"));
    expect(res.status).toBe(401);
  });

  it("tells a signed-in client the gym's timezone", async () => {
    expect((await request(app).get("/api/config")).status).toBe(401);

    const res = await request(app).get("/api/config").set(bearer(staffId, "Staff"));
    expect(res.status).toBe(200);
    expect(res.body.timeZone).toEqual(expect.any(String));
  });
});
