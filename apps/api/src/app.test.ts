import { createHash, randomUUID } from "node:crypto";
import type {
  AuthUser,
  PlanningInput,
  RunSummary,
  SavedRun,
} from "@up-rent/shared";
import { demoInput } from "@up-rent/shared/demo";
import { validateSolution } from "@up-rent/optimizer";
import request, { type Response } from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import type { AuthRepository, SessionTokens } from "./repositories/auth.js";
import type { PlanningRepository } from "./repositories/planning.js";

const secure = {
  "X-Forwarded-Proto": "https",
  Origin: "https://localhost:5173",
};
const accessCookie = "__Secure-uprent_access";
const refreshCookie = "__Secure-uprent_refresh";
const testToken = "x".repeat(43);
const testPassword = "a long test password";

function testHarness(input: PlanningInput = structuredClone(demoInput)) {
  const runs = new Map<string, SavedRun>();
  const repository: PlanningRepository = {
    async readCatalog() {
      return { input, references: { vehicles: {}, locations: {}, orders: {} } };
    },
    async createOrder(selection) {
      const machine = input.machines.find(
        ({ code }) => code === selection.machineCode,
      );
      const pickupLocation = input.locations.find(
        ({ code }) => code === selection.pickupLocationCode,
      );
      const deliveryLocation = input.locations.find(
        ({ code }) => code === selection.deliveryLocationCode,
      );
      if (!machine || !pickupLocation || !deliveryLocation) return null;
      const order = { code: `N${input.orders.length + 1}`, ...selection };
      input.orders.push(order);
      return { ...order, machine, pickupLocation, deliveryLocation };
    },
    async saveRun(catalog, result) {
      const run = structuredClone({
        ...result,
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        input: catalog.input,
      });
      runs.set(run.id, run);
      return run;
    },
    async listRuns() {
      return [...runs.values()].map((run): RunSummary => ({
        id: run.id,
        algorithm: run.algorithm,
        createdAt: run.createdAt,
        totalDistanceKm: run.totalDistanceKm,
        completedOrderCount: run.completedOrderCount,
        inputOrderCount: run.inputOrderCount,
        status: run.status,
      }));
    },
    async getRun(id) {
      return runs.get(id) ?? null;
    },
  };
  const user = { id: randomUUID(), username: "fixture" };
  const users = new Map<string, AuthUser & { passwordHash: string }>();
  const sessions = new Map<
    string,
    SessionTokens & { user: AuthUser; previousRefreshHash?: string }
  >();
  const testHash = createHash("sha256").update(testToken).digest("hex");
  const future = new Date(Date.now() + 60_000);
  sessions.set(testHash, {
    user,
    accessTokenHash: testHash,
    refreshTokenHash: "fixture-refresh",
    accessExpiresAt: future,
    refreshExpiresAt: future,
  });

  const auth: AuthRepository = {
    async userByUsername(username) {
      return users.get(username) ?? null;
    },
    async register(username, passwordHash, tokens) {
      if (users.has(username)) return null;
      const user = { id: randomUUID(), username };
      users.set(username, { ...user, passwordHash });
      sessions.set(tokens.accessTokenHash, { ...tokens, user });
      return user;
    },
    async createSession(id, tokens) {
      const user = Array.from(users.values()).find((value) => value.id === id)!;
      sessions.set(tokens.accessTokenHash, {
        ...tokens,
        user: { id, username: user.username },
      });
    },
    async userByAccess(hash, now) {
      const session = sessions.get(hash);
      if (
        !session ||
        session.accessExpiresAt <= now ||
        session.refreshExpiresAt <= now
      )
        return null;
      return session.user;
    },
    async rotateSession(hash, tokens, now) {
      const old = Array.from(sessions.values()).find(
        (session) => session.refreshTokenHash === hash,
      );
      if (!old || old.refreshExpiresAt <= now) return null;
      sessions.delete(old.accessTokenHash);
      sessions.set(tokens.accessTokenHash, {
        ...old,
        ...tokens,
        previousRefreshHash: hash,
      });
      return old.refreshExpiresAt;
    },
    async revokeSession(access, refresh) {
      for (const session of sessions.values()) {
        if (
          session.accessTokenHash === access ||
          (refresh &&
            [session.refreshTokenHash, session.previousRefreshHash].includes(
              refresh,
            ))
        ) {
          sessions.delete(session.accessTokenHash);
        }
      }
    },
  };
  return { app: createApp(repository, auth), users, sessions };
}

function setup(input?: PlanningInput) {
  return request
    .agent(testHarness(input).app)
    .set({ ...secure, Cookie: `${accessCookie}=${testToken}` });
}

function cookies(response: Response) {
  const headers = response.get("Set-Cookie") as unknown as string[];
  return headers.map((header) => header.split(";")[0]);
}

describe("planning API", () => {
  it("answers the health check", async () => {
    await setup()
      .get("/api/health")
      .expect(200, { data: { status: "ok" } });
  });

  it("serves vehicles, machines, locations, and orders with related data", async () => {
    const api = setup();
    const [vehicles, machines, locations, orders] = await Promise.all([
      api.get("/api/vehicles").expect(200),
      api.get("/api/machines").expect(200),
      api.get("/api/locations").expect(200),
      api.get("/api/orders").expect(200),
    ]);
    expect(vehicles.body.data).toEqual(demoInput.vehicles);
    expect(machines.body.data).toEqual(demoInput.machines);
    expect(locations.body.data).toEqual(demoInput.locations);
    expect(orders.body.data).toHaveLength(10);
    expect(orders.body.data[0]).toMatchObject({
      code: "N01",
      machine: { code: "M01", weightKg: 800 },
      pickupLocation: { code: "L1", xKm: 3, yKm: 8 },
      deliveryLocation: { code: "L3" },
    });
  });

  it("validates, saves and reloads complete plans and exposes history", async () => {
    const input = structuredClone(demoInput);
    const api = setup(input);
    await api.get("/api/optimization-runs").expect(200, { data: [] });
    const created = await api
      .post("/api/optimization-runs")
      .send({ seed: 13 })
      .expect(201);
    const saved: SavedRun = created.body.data;
    expect(saved).toMatchObject({
      completedOrderCount: 10,
      status: "COMPLETE",
      settings: { seed: 13 },
    });
    expect(validateSolution(saved.input, saved).valid).toBe(true);
    input.locations[0].name = "Izmijenjeni naziv";
    await api
      .get(`/api/optimization-runs/${saved.id}`)
      .expect(200, created.body);
    const history = await api.get("/api/optimization-runs").expect(200);
    expect(history.body.data).toEqual([
      expect.objectContaining({ id: saved.id, completedOrderCount: 10 }),
    ]);
    expect(history.body.data[0]).not.toHaveProperty("routes");
  });

  it("creates a transport order and includes it in subsequent planning snapshots", async () => {
    const api = setup();
    const selection = {
      machineCode: "M01",
      pickupLocationCode: "L3",
      deliveryLocationCode: "L0",
    };
    const created = await api.post("/api/orders").send(selection).expect(201);
    expect(created.body.data).toMatchObject({
      code: "N11",
      ...selection,
      machine: { code: "M01", weightKg: 800 },
      pickupLocation: { code: "L3" },
      deliveryLocation: { code: "L0" },
    });
    const orders = await api.get("/api/orders").expect(200);
    expect(orders.body.data).toHaveLength(11);
    expect(orders.body.data).toContainEqual(created.body.data);
    const plan = await api.post("/api/optimization-runs").expect(201);
    expect(plan.body.data.inputOrderCount).toBe(11);
    expect(plan.body.data.input.orders).toContainEqual({
      code: "N11",
      ...selection,
    });
    expect(validateSolution(plan.body.data.input, plan.body.data).valid).toBe(
      true,
    );
  });

  it("rejects omitted or unknown selections without adding an order", async () => {
    const api = setup();
    const selection = {
      machineCode: "M01",
      pickupLocationCode: "L1",
      deliveryLocationCode: "L0",
    };
    await api.post("/api/orders").send({ machineCode: "M01" }).expect(400);
    for (const unknown of [
      { machineCode: "M999" },
      { pickupLocationCode: "L999" },
      { deliveryLocationCode: "L999" },
    ]) {
      const response = await api
        .post("/api/orders")
        .send({ ...selection, ...unknown })
        .expect(422);
      expect(response.body.error.code).toBe("INVALID_REFERENCE");
    }
    expect((await api.get("/api/orders").expect(200)).body.data).toHaveLength(
      10,
    );
  });

  it("returns partial coverage and preserves the reason for an overweight order", async () => {
    const input = structuredClone(demoInput);
    input.machines[0].weightKg = 14_000;
    const api = setup(input);
    const created = await api.post("/api/optimization-runs").expect(201);
    expect(created.body.data).toMatchObject({
      completedOrderCount: 9,
      status: "PARTIAL",
      unassignedOrders: [{ orderCode: "N01", reasonCode: "VEHICLE_CAPACITY" }],
    });
    await api
      .get(`/api/optimization-runs/${created.body.data.id}`)
      .expect(200, created.body);
  });

  it("reports malformed settings, malformed JSON, and an unknown run", async () => {
    const api = setup();
    const settings = await api
      .post("/api/optimization-runs")
      .send({ maxIterations: -1 })
      .expect(400);
    expect(settings.body.error.code).toBe("INVALID_REQUEST");
    await api
      .post("/api/optimization-runs")
      .send("null")
      .set("Content-Type", "application/json")
      .expect(400);
    const invalidJson = await api
      .post("/api/optimization-runs")
      .send("{")
      .set("Content-Type", "application/json")
      .expect(400);
    expect(invalidJson.body.error.code).toBe("INVALID_JSON");
    await api.get("/api/optimization-runs/invalid").expect(400);
    const missing = await api
      .get(`/api/optimization-runs/${randomUUID()}`)
      .expect(404);
    expect(missing.body.error.code).toBe("RUN_NOT_FOUND");
  });

  it("rejects inconsistent catalog references instead of saving a run", async () => {
    const input = structuredClone(demoInput);
    input.orders[0].pickupLocationCode = "UNKNOWN";
    const api = setup(input);
    expect((await api.get("/api/orders").expect(422)).body.error.code).toBe(
      "INVALID_REFERENCE",
    );
    expect(
      (await api.post("/api/optimization-runs").expect(422)).body.error.code,
    ).toBe("INVALID_PLANNING_INPUT");
    await api.get("/api/optimization-runs").expect(200, { data: [] });
  });
});

describe("authentication API", () => {
  it("requires HTTPS and the same origin for mutations", async () => {
    const api = request(testHarness().app);
    const http = await api
      .post("/api/auth/login")
      .set("Origin", secure.Origin)
      .expect(403);
    expect(http.body.error.code).toBe("HTTPS_REQUIRED");
    const crossOrigin = await api
      .post("/api/auth/refresh")
      .set({ ...secure, Origin: "https://other.test" })
      .expect(403);
    expect(crossOrigin.body.error.code).toBe("ORIGIN_NOT_ALLOWED");
    await api
      .post("/api/optimization-runs")
      .set("X-Forwarded-Proto", "https")
      .expect(403);
    await api.get("/api/orders").set(secure).expect(401);
  });

  it("registers and logs in with secure, HTTP-only cookies and a hashed password", async () => {
    const { app, users } = testHarness();
    const api = request.agent(app).set(secure);
    await api
      .post("/api/auth/register")
      .send({ username: "tester", password: "short" })
      .expect(400);
    const created = await api
      .post("/api/auth/register")
      .send({ username: "  Tester ", password: testPassword })
      .expect(201);
    expect(created.body.data).toEqual({
      id: expect.any(String),
      username: "tester",
    });
    expect(users.get("tester")?.passwordHash).toMatch(/^scrypt-v1\$/);
    const rawCookies = created.get("Set-Cookie") as unknown as string[];
    expect(rawCookies).toHaveLength(2);
    for (const cookie of rawCookies)
      expect(cookie).toMatch(/; HttpOnly; Secure; SameSite=Strict$/);
    expect(rawCookies[0]).toContain("Path=/api;");
    expect(rawCookies[1]).toContain("Path=/api/auth;");
    await api
      .get("/api/auth/me")
      .set("Cookie", cookies(created)[0])
      .expect(200, created.body);
    await api.get("/api/orders").set("Cookie", cookies(created)[0]).expect(200);
    await api
      .post("/api/auth/register")
      .send({ username: "TESTER", password: testPassword })
      .expect(409);
    const invalid = await api
      .post("/api/auth/login")
      .send({ username: "tester", password: "incorrect" })
      .expect(401);
    const unknown = await api
      .post("/api/auth/login")
      .send({ username: "missing", password: "incorrect" })
      .expect(401);
    expect(invalid.body).toEqual(unknown.body);
    const signedIn = await api
      .post("/api/auth/login")
      .send({ username: "TESTER", password: testPassword })
      .expect(200);
    expect(signedIn.body).toEqual(created.body);
    expect(cookies(signedIn)).not.toEqual(cookies(created));
  });

  it("rotates both tokens and allows only one refresh with a given token", async () => {
    const { app, sessions } = testHarness();
    const api = request.agent(app).set(secure);
    const signUp = await api
      .post("/api/auth/register")
      .send({ username: "tester", password: testPassword })
      .expect(201);
    const [oldAccess, oldRefresh] = cookies(signUp);
    const oldHash = createHash("sha256")
      .update(oldAccess.slice(accessCookie.length + 1))
      .digest("hex");
    sessions.get(oldHash)!.accessExpiresAt = new Date(0);
    await api.get("/api/orders").set("Cookie", oldAccess).expect(401);

    const replies = await Promise.all(
      [1, 2].map(() => api.post("/api/auth/refresh").set("Cookie", oldRefresh)),
    );
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 401]);
    const [access, refresh] = cookies(
      replies.find((reply) => reply.status === 200)!,
    );
    expect(access).not.toBe(oldAccess);
    expect(refresh).not.toBe(oldRefresh);
    await api
      .get("/api/auth/me")
      .set("Cookie", access)
      .expect(200, signUp.body);
    await api.post("/api/auth/refresh").set("Cookie", oldRefresh).expect(401);

    const logout = await api
      .post("/api/auth/logout")
      .set("Cookie", oldRefresh)
      .expect(200);
    expect(cookies(logout)).toEqual([`${accessCookie}=`, `${refreshCookie}=`]);
    await api.get("/api/orders").set("Cookie", access).expect(401);
    await api.post("/api/auth/refresh").set("Cookie", refresh).expect(401);
  });

  it("rejects an expired refresh session and rate-limits login attempts", async () => {
    const { app, sessions } = testHarness();
    const api = request.agent(app).set(secure);
    const signedUp = await api
      .post("/api/auth/register")
      .send({ username: "tester", password: testPassword })
      .expect(201);
    const [, refresh] = cookies(signedUp);
    const hash = createHash("sha256")
      .update(refresh.slice(refreshCookie.length + 1))
      .digest("hex");
    const session = Array.from(sessions.values()).find(
      (item) => item.refreshTokenHash === hash,
    )!;
    session.refreshExpiresAt = new Date(0);
    await api.post("/api/auth/refresh").set("Cookie", refresh).expect(401);
    for (let attempt = 0; attempt < 9; attempt++) {
      await api.post("/api/auth/login").send({}).expect(400);
    }
    await api.post("/api/auth/login").send({}).expect(429);
  });
});
