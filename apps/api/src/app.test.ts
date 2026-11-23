import { createHash, randomUUID } from "node:crypto";
import type {
  AuthUser,
  NewOrder,
  PlanningInput,
  RunSummary,
  SavedRun,
} from "@up-rent/shared";
import { demoInput } from "@up-rent/shared/demo";
import { validateSolution } from "@up-rent/optimizer";
import request, { type Response } from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { ApiError } from "./middleware/errors.js";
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
  let nextOrder = input.orders.length + 1;
  function findIndex<T extends { code: string }>(records: T[], code: string) {
    const index = records.findIndex((record) => record.code === code);
    if (index < 0) throw new ApiError(404, "NOT_FOUND", "Zapis nije pronađen.");
    return index;
  }
  function saveRecord<T extends { code: string }>(
    records: T[],
    record: T,
    code?: string,
  ) {
    if (code === undefined) records.push(record);
    else records[findIndex(records, code)] = record;
    return record;
  }
  function saveOrder(selection: NewOrder, code?: string) {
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
    const order = saveRecord(
      input.orders,
      { code: code ?? `N${nextOrder++}`, ...selection },
      code,
    );
    return { ...order, machine, pickupLocation, deliveryLocation };
  }
  const repository: PlanningRepository = {
    async readCatalog() {
      return { input, references: { vehicles: {}, locations: {}, orders: {} } };
    },
    async createOrder(selection) {
      return saveOrder(selection);
    },
    async updateOrder(code, selection) {
      return saveOrder(selection, code);
    },
    async deleteOrder(code) {
      input.orders.splice(findIndex(input.orders, code), 1);
    },
    async saveVehicle(record, code) {
      return saveRecord(input.vehicles, record, code);
    },
    async deleteVehicle(code) {
      input.vehicles.splice(findIndex(input.vehicles, code), 1);
    },
    async saveMachine(record, code) {
      return saveRecord(input.machines, record, code);
    },
    async deleteMachine(code) {
      input.machines.splice(findIndex(input.machines, code), 1);
    },
    async saveLocation(record, code) {
      return saveRecord(input.locations, record, code);
    },
    async deleteLocation(code) {
      input.locations.splice(findIndex(input.locations, code), 1);
    },
    async saveRun(catalog, result, { name, plannedStartAt }) {
      const run = structuredClone({
        ...result,
        id: randomUUID(),
        name: name ?? null,
        plannedStartAt,
        createdAt: new Date().toISOString(),
        input: catalog.input,
      });
      runs.set(run.id, run);
      return run;
    },
    async listRuns() {
      return [...runs.values()].map((run): RunSummary => ({
        id: run.id,
        name: run.name,
        plannedStartAt: run.plannedStartAt,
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
    async deleteRun(id) {
      return runs.delete(id);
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

  it("optimizes only selected orders and saves that selection in the snapshot", async () => {
    const api = setup();
    await api
      .post("/api/optimization-runs")
      .send({ orderCodes: [] })
      .expect(400);
    const missing = await api
      .post("/api/optimization-runs")
      .send({ orderCodes: ["N01", "N999"] })
      .expect(422);
    expect(missing.body.error.code).toBe("INVALID_REFERENCE");
    await api.get("/api/optimization-runs").expect(200, { data: [] });

    const selected = ["N01", "N03"];
    const { body } = await api
      .post("/api/optimization-runs")
      .send({ orderCodes: selected })
      .expect(201);
    expect(body.data).toMatchObject({
      inputOrderCount: 2,
      completedOrderCount: 2,
      unassignedOrders: [],
    });
    expect(
      body.data.input.orders.map(({ code }: { code: string }) => code),
    ).toEqual(selected);
    expect(body.data.settings).not.toHaveProperty("orderCodes");
    await api.get(`/api/optimization-runs/${body.data.id}`).expect(200, body);
    expect((await api.get("/api/orders").expect(200)).body.data).toHaveLength(
      10,
    );
  });

  it("keeps optimization previews private and saves an exact result only on request", async () => {
    const { app } = testHarness();
    const api = request
      .agent(app)
      .set({ ...secure, Cookie: `${accessCookie}=${testToken}` });
    const selection = {
      orderCodes: ["N01", "N03"],
      vehicleCodes: ["B"],
      plannedStartAt: "2026-11-23T08:30:00+01:00",
      maxIterations: 0,
    };
    await api
      .post("/api/optimization-previews")
      .send({ vehicleCodes: [] })
      .expect(400);
    const unknownVehicle = await api
      .post("/api/optimization-previews")
      .send({ vehicleCodes: ["B", "Z"] })
      .expect(422);
    expect(unknownVehicle.body.error.code).toBe("INVALID_VEHICLE_REFERENCE");
    const first = (
      await api.post("/api/optimization-previews").send(selection).expect(201)
    ).body.data;
    const preview = (
      await api.post("/api/optimization-previews").send(selection).expect(201)
    ).body.data;
    expect(preview.id).not.toBe(first.id);
    expect(preview.routes).toEqual(first.routes);
    expect(
      preview.input.vehicles.map(({ code }: { code: string }) => code),
    ).toEqual(["B"]);
    expect(
      preview.routes.map(
        ({ vehicleCode }: { vehicleCode: string }) => vehicleCode,
      ),
    ).toEqual(["B"]);
    expect(preview.name).toBeNull();
    expect(preview.plannedStartAt).toBe("2026-11-23T07:30:00.000Z");
    const path = `/api/optimization-previews/${preview.id}`;
    await api.get(path).expect(200, { data: preview });
    await api.get("/api/optimization-runs").expect(200, { data: [] });

    const registration = await request(app)
      .post("/api/auth/register")
      .set(secure)
      .send({ username: "another_user", password: testPassword })
      .expect(201);
    const other = request
      .agent(app)
      .set({ ...secure, Cookie: cookies(registration).join("; ") });
    await other.get(path).expect(404);
    await other
      .post(`${path}/save`)
      .send({ name: "Not my preview" })
      .expect(404);
    await api.post(`${path}/save`).send({ name: " " }).expect(400);
    await api
      .post(`${path}/save`)
      .send({ name: "x".repeat(121) })
      .expect(400);

    const [firstSave, secondSave] = await Promise.all([
      api
        .post(`${path}/save`)
        .send({ name: " Morning deliveries " })
        .expect(201),
      api
        .post(`${path}/save`)
        .send({ name: " Morning deliveries " })
        .expect(201),
    ]);
    expect(firstSave.body).toEqual(secondSave.body);
    expect(firstSave.body.data).toMatchObject({
      input: preview.input,
      settings: preview.settings,
      routes: preview.routes,
      name: "Morning deliveries",
      plannedStartAt: preview.plannedStartAt,
    });
    await api
      .get(`/api/optimization-runs/${firstSave.body.data.id}`)
      .expect(200, firstSave.body);
    const history = await api.get("/api/optimization-runs").expect(200);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0].name).toBe("Morning deliveries");
  });

  it("deletes a saved optimization by ID and leaves other runs intact", async () => {
    const api = setup();
    const created = await api.post("/api/optimization-runs").expect(201);
    const retained = await api.post("/api/optimization-runs").expect(201);
    const path = `/api/optimization-runs/${created.body.data.id}`;

    await api.delete("/api/optimization-runs/invalid").expect(400);
    await api.delete(path).expect(200, { data: null });
    await api.get(path).expect(404);
    const missing = await api.delete(path).expect(404);
    expect(missing.body.error.code).toBe("RUN_NOT_FOUND");
    const history = await api.get("/api/optimization-runs").expect(200);
    expect(history.body.data.map(({ id }: RunSummary) => id)).toEqual([
      retained.body.data.id,
    ]);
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

  it("rejects omitted, duplicate, or unknown selections without adding an order", async () => {
    const api = setup();
    const selection = {
      machineCode: "M01",
      pickupLocationCode: "L1",
      deliveryLocationCode: "L0",
    };
    await api.post("/api/orders").send({ machineCode: "M01" }).expect(400);
    await api
      .post("/api/orders")
      .send({
        ...selection,
        deliveryLocationCode: selection.pickupLocationCode,
      })
      .expect(400);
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

  it("creates, reads, updates, and deletes catalog records", async () => {
    const api = setup();
    const machine = { code: "M99", weightKg: 900 };
    const location = {
      code: "L99",
      name: "Nova lokacija",
      xKm: -12,
      yKm: 14.5,
      isBase: false,
    };
    await api
      .post("/api/machines")
      .send(machine)
      .expect(201, { data: machine });
    await api
      .post("/api/locations")
      .send(location)
      .expect(201, { data: location });
    const selection = {
      machineCode: machine.code,
      pickupLocationCode: location.code,
      deliveryLocationCode: "L0",
    };
    const created = await api.post("/api/orders").send(selection).expect(201);
    const orderPath = `/api/orders/${created.body.data.code}`;
    await api.get(orderPath).expect(200, created.body);
    await api
      .put("/api/machines/M99")
      .send({ ...machine, weightKg: 1000 })
      .expect(200);
    await api
      .put("/api/locations/L99")
      .send({ ...location, yKm: 20 })
      .expect(200);
    const edited = await api
      .put(orderPath)
      .send({ ...selection, deliveryLocationCode: "L1" })
      .expect(200);
    expect(edited.body.data).toMatchObject({
      deliveryLocationCode: "L1",
      machine: { weightKg: 1000 },
      pickupLocation: { yKm: 20 },
    });
    await api.delete(orderPath).expect(200, { data: null });
    await api.delete("/api/machines/M99").expect(200, { data: null });
    await api.delete("/api/locations/L99").expect(200, { data: null });
    await api.get(orderPath).expect(404);
    await api.get("/api/machines/M99").expect(404);
    await api.get("/api/locations/L99").expect(404);
  });

  it("manages vehicles and preserves their details in saved plans", async () => {
    const input = structuredClone(demoInput);
    input.vehicles = [];
    const api = setup(input);
    const vehicle = {
      code: "V99",
      name: "Novo vozilo",
      maxPayloadKg: 8000,
      maxMachineCount: 2,
    };
    await api
      .post("/api/vehicles")
      .send({ ...vehicle, maxMachineCount: 0 })
      .expect(400);
    await api
      .post("/api/vehicles")
      .send(vehicle)
      .expect(201, { data: vehicle });
    await api.get("/api/vehicles/V99").expect(200, { data: vehicle });
    const edited = { ...vehicle, code: "V100", maxPayloadKg: 9500 };
    await api
      .put("/api/vehicles/V99")
      .send(edited)
      .expect(200, { data: edited });
    await api.get("/api/vehicles/V99").expect(404);
    const plan = await api.post("/api/optimization-runs").expect(201);
    expect(plan.body.data.input.vehicles).toEqual([edited]);
    await api.delete("/api/vehicles/V100").expect(200, { data: null });
    await api.get("/api/vehicles").expect(200, { data: [] });
    await api.post("/api/optimization-runs").expect(422);
    await api
      .get(`/api/optimization-runs/${plan.body.data.id}`)
      .expect(200, plan.body);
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
