import { createHash, randomUUID } from "node:crypto";
import type {
  AuthUser,
  Driver,
  NewOrder,
  PlanningInput,
  RunSummary,
  SavedRun,
} from "@up-rent/shared";
import { demoInput } from "@up-rent/shared/demo";
import { validateSolution } from "@up-rent/optimizer";
import request, { type Response } from "supertest";
import { describe, expect, it, vi } from "vitest";
import { GoogleAuth } from "google-auth-library";
import { createApp } from "./app.js";
import { googleModel, googleResult } from "./services/google-model.js";
import { DEFAULT_SETTINGS } from "@up-rent/shared";
import { googleFleet } from "./services/google-fleet.js";
import { ApiError } from "./middleware/errors.js";
import type { AuthRepository, SessionTokens } from "./repositories/auth.js";
import type {
  GoogleUsageSnapshot,
  PlanningRepository,
  VehiclePhoto,
} from "./repositories/planning.js";
import {
  googleBillingMonth,
  summarizeGoogleUsage,
} from "./services/google-analytics.js";

const secure = {
  "X-Forwarded-Proto": "https",
  Origin: "https://localhost:5173",
};
const accessCookie = "__Secure-uprent_access";
const refreshCookie = "__Secure-uprent_refresh";
const testToken = "x".repeat(43);
const testPassword = "a long test password";

function testHarness(
  input: PlanningInput = structuredClone(demoInput),
  reserve: (count: number) => Promise<boolean> = async () => true,
) {
  const runs = new Map<string, SavedRun>();
  const googleRequests: GoogleUsageSnapshot["requests"] = [];
  const photos = new Map<string, VehiclePhoto>();
  const drivers: Driver[] = [];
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
    async reserveGoogleSolve(request) {
      if (!(await reserve(request.shipmentCount))) return null;
      const id = randomUUID();
      googleRequests.push({
        ...request,
        id,
        createdAt: new Date().toISOString(),
        outcome: "PENDING",
        run: null,
      });
      return id;
    },
    async finishGoogleSolve(id, outcome) {
      const request = googleRequests.find((request) => request.id === id);
      if (request) request.outcome = outcome;
    },
    async readGoogleUsage(month) {
      const requests = googleRequests.filter(
        (entry) => googleBillingMonth(new Date(entry.createdAt)) === month,
      );
      return {
        months: [],
        requests,
        reservedShipments: requests.reduce(
          (total, entry) => total + entry.shipmentCount,
          0,
        ),
      };
    },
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
    async getVehiclePhoto(code) {
      return photos.get(code) ?? null;
    },
    async saveVehiclePhoto(code, photo) {
      findIndex(input.vehicles, code);
      photos.set(code, photo);
    },
    async deleteVehiclePhoto(code) {
      photos.delete(code);
    },
    async listDrivers() {
      return drivers;
    },
    async saveDriver(record, code) {
      const previous =
        code === undefined ? undefined : drivers[findIndex(drivers, code)];
      return saveRecord(
        drivers,
        { drivingDate: null, drivingMinutes: 0, ...previous, ...record },
        code,
      );
    },
    async deleteDriver(code) {
      drivers.splice(findIndex(drivers, code), 1);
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
    async saveRun(catalog, result, { name, plannedStartAt, googleSolveId }) {
      const run = structuredClone({
        ...result,
        id: randomUUID(),
        name: name ?? null,
        plannedStartAt,
        createdAt: new Date().toISOString(),
        input: catalog.input,
      });
      runs.set(run.id, run);
      const request = googleRequests.find(
        (entry) => entry.id === googleSolveId,
      );
      if (request) request.run = { id: run.id, name: run.name };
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
  it("ranks Google plans by completed orders, active trucks and then road distance", () => {
    const input = structuredClone(demoInput);
    input.locations = input.locations.map((location, i) => ({
      ...location,
      latitude: 45 + i / 100,
      longitude: 16,
    }));
    input.orders = input.orders.slice(0, 3);
    const model = googleModel(input, "2026-11-25T08:00:00Z");
    const [transition] = model.transitionAttributes;
    for (const shipment of model.shipments) {
      for (const visit of [...shipment.pickups, ...shipment.deliveries]) {
        expect(visit.tags).toContain(transition.srcTag);
        expect(visit.tags).toContain(transition.dstTag);
      }
    }
    for (const vehicle of model.vehicles) {
      expect(vehicle).not.toHaveProperty("startTags");
      expect(vehicle).not.toHaveProperty("endTags");
    }
    function cost(visitsPerTruck: number[], skipped: number, roadKm: number) {
      const betweenVisits = visitsPerTruck.reduce(
        (count, visits) => count + Math.max(visits - 1, 0),
        0,
      );
      return (
        betweenVisits * transition.cost +
        skipped * model.shipments[0].penaltyCost +
        roadKm * model.vehicles[0].costPerKilometer
      );
    }
    // One truck completes all three before any plan that skips a job.
    expect(cost([6, 0], 0, 200)).toBeLessThan(cost([2, 2], 1, 50));
    expect(cost([4, 2], 0, 210)).toBeLessThan(cost([6, 0], 0, 200));
    expect(cost([2, 4], 0, 205)).toBeLessThan(cost([4, 2], 0, 210));
  });
  it("validates for free, reserves before solving and saves a Google preview without another remote call", async () => {
    const reserve = vi.fn(async (count: number) => count === 1);
    const input: PlanningInput = structuredClone(demoInput);
    input.locations = input.locations.map((l, i) => ({
      ...l,
      latitude: 45 + i / 100,
      longitude: 16 + i / 100,
    }));
    const { app } = testHarness(input, reserve);
    const api = request
      .agent(app)
      .set({ ...secure, Cookie: `${accessCookie}=${testToken}` });
    vi.stubEnv("GOOGLE_ROUTE_PROJECT_ID", "fixture-project");
    vi.stubEnv("GOOGLE_ROUTE_ENABLE_SOLVE", "false");
    vi.spyOn(GoogleAuth.prototype, "getAccessToken").mockResolvedValue(
      "test-token",
    );
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const payload = JSON.parse(String(init.body));
      expect(payload.model.globalStartTime).toBe("2026-11-25T08:00:00.000Z");
      expect(Date.parse(payload.model.globalEndTime) % 1000).toBe(0);
      expect(payload.model.shipments).toHaveLength(1);
      expect(payload.model.durationDistanceMatrices).toBeUndefined();
      expect(payload.model.vehicles[0].startLocation).toEqual({
        latitude: 45,
        longitude: 16,
      });
      expect(payload.model.vehicles[0].endLocation).toEqual(
        payload.model.vehicles[0].startLocation,
      );
      expect(payload.model.shipments[0].pickups[0].arrivalLocation).toEqual({
        latitude: 45.01,
        longitude: 16.01,
      });
      expect(payload.model.shipments[0].allowedVehicleIndices).toBeUndefined();
      expect(payload.populatePolylines).toBe(
        payload.solvingMode !== "VALIDATE_ONLY",
      );
      expect(payload.considerRoadTraffic).toBe(
        payload.solvingMode !== "VALIDATE_ONLY",
      );
      expect(payload.model.vehicles[0]).not.toHaveProperty("heightM");
      expect(payload.model.vehicles[0].travelDurationLimit.maxDuration).toBe(
        "32400s",
      );
      expect(payload.model.shipments[0].loadDemands.kg.amount).toBe("800");
      if (payload.solvingMode === "VALIDATE_ONLY")
        return globalThis.Response.json({});
      expect(reserve).toHaveBeenCalledWith(1);
      return globalThis.Response.json({
        metrics: { totalCost: 42 },
        routes: [
          {
            vehicleEndTime: "2026-11-25T09:05:00Z",
            hasTrafficInfeasibilities: true,
            routePolyline: { points: "sample" },
            visits: [
              { isPickup: true, startTime: "2026-11-25T08:10:00Z" },
              { startTime: "2026-11-25T08:35:00Z" },
            ],
            transitions: [
              { travelDuration: "600s", travelDistanceMeters: 10000 },
              { travelDuration: "420s", travelDistanceMeters: 4000 },
              {
                travelDuration: "600s",
                travelDistanceMeters: 7000,
                trafficInfoUnavailable: true,
              },
            ],
          },
        ],
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const selection = {
      provider: "google",
      plannedStartAt: "2026-11-25T08:00:00.123Z",
      orderCodes: ["N01"],
      vehicleCodes: ["A"],
    };
    try {
      await api
        .post("/api/optimization-validations/google")
        .send(selection)
        .expect(200, { data: { valid: true } });
      await api.post("/api/optimization-previews").send(selection).expect(503);
      expect(reserve).not.toHaveBeenCalled();
      vi.stubEnv("GOOGLE_ROUTE_ENABLE_SOLVE", "true");
      await api
        .post("/api/optimization-previews")
        .send({ ...selection, orderCodes: ["N01", "N02"] })
        .expect(429);
      const preview = await api
        .post("/api/optimization-previews")
        .send(selection)
        .expect(201);
      const plan: SavedRun = preview.body.data;
      expect(plan.algorithm).toBe("Google Route Optimization");
      expect(preview.body.data.googleResponse).toMatchObject({
        metrics: { totalCost: 42 },
        routes: [{ routePolyline: { points: "sample" } }],
      });
      const opened = await api
        .get(`/api/optimization-previews/${plan.id}`)
        .expect(200);
      expect(opened.body.data.googleResponse).toEqual(
        preview.body.data.googleResponse,
      );
      expect(plan.routes[0]).toMatchObject({
        drivingMinutes: 27,
        elapsedMinutes: 67,
        totalDistanceKm: 21,
        completedOrderCount: 1,
        roadPolyline: "sample",
      });
      expect(plan.routes[0].stops.map((s) => s.locationCode)).toEqual([
        "L0",
        "L1",
        "L3",
        "L0",
      ]);
      expect(plan.routes[0].stops[2].arrivalMinutes).toBe(37);
      expect(plan.diagnostics.traffic).toEqual({
        roadLegs: 3,
        unavailableLegs: 1,
        vehiclesAtRisk: ["A"],
      });
      const saved = await api
        .post(`/api/optimization-previews/${plan.id}/save`)
        .send({ name: "Google preview" })
        .expect(201);
      expect(saved.body.data.diagnostics.traffic).toEqual(
        plan.diagnostics.traffic,
      );
      expect(saved.body.data).not.toHaveProperty("googleResponse");
      const usage = await api.get("/api/google-analytics").expect(200);
      expect(usage.body.data.reservedShipments).toBe(1);
      expect(usage.body.data.requests).toHaveLength(1);
      expect(usage.body.data.requests[0]).toMatchObject({
        outcome: "COMPLETED",
        shipmentCount: 1,
        estimatedCostCents: 0,
        afterFreeCents: 1,
        run: { id: saved.body.data.id, name: "Google preview" },
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
  it("estimates Google costs by SKU after the free allowance and separates unknown outcomes", () => {
    const month = "2026-11";
    const base = {
      id: "1",
      createdAt: "2026-11-26T09:00:00Z",
      vehicleCount: 2,
      shipmentCount: 1000,
      estimatedUnits: 1000,
      outcome: "COMPLETED" as const,
      run: null,
    };
    const data = summarizeGoogleUsage(month, {
      months: [month],
      reservedShipments: 1013,
      requests: [
        base,
        { ...base, id: "2", shipmentCount: 5, estimatedUnits: 5 },
        {
          ...base,
          id: "3",
          shipmentCount: 5,
          estimatedUnits: 5,
          outcome: "UNKNOWN",
        },
      ],
    });
    expect(data.estimatedCostCents).toBe(15);
    expect(data.untrackedShipments).toBe(3);
    expect(
      data.requests.map(({ estimatedCostCents }) => estimatedCostCents),
    ).toEqual([null, 15, 0]);
  });

  it("requires GPS for Google planning before submitting a model", async () => {
    const res = await setup()
      .post("/api/optimization-validations/google")
      .send({ orderCodes: ["N01"], vehicleCodes: ["A"] })
      .expect(422);
    expect(res.body.error.code).toBe("MISSING_GPS");
  });
  it("stores geographic locations and rejects incomplete or out-of-range coordinates", async () => {
    const api = setup();
    const location = {
      code: "GPS",
      name: "Test GPS",
      latitude: 45.76,
      longitude: 15.9,
      isBase: false,
    };
    await api
      .post("/api/locations")
      .send({ ...location, latitude: 91 })
      .expect(400);
    await api
      .post("/api/locations")
      .send({ ...location, longitude: null })
      .expect(400);
    const res = await api.post("/api/locations").send(location).expect(201);
    expect(res.body.data).toMatchObject(location);
  });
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

  it("creates a driver from daily availability and preserves older driving records on shift edits", async () => {
    const api = setup();
    const driver = {
      code: "V01",
      name: "Test Driver",
      shiftStart: "07:00",
      shiftEnd: "16:00",
      drivingDate: "2026-11-26",
      drivingMinutes: 120,
    };
    await api
      .post("/api/drivers")
      .send({ ...driver, shiftStart: "25:00" })
      .expect(400);
    await api
      .post("/api/drivers")
      .send({ ...driver, drivingDate: "2026-02-30" })
      .expect(400);
    const { drivingDate, drivingMinutes, ...availability } = driver;
    await api
      .post("/api/drivers")
      .send(availability)
      .expect(201, {
        data: { ...availability, drivingDate: null, drivingMinutes: 0 },
      });
    await api
      .put("/api/drivers/V01")
      .send({ ...availability, drivingDate, drivingMinutes })
      .expect(200, { data: driver });
    const updated = { ...driver, shiftEnd: "17:00" };
    await api
      .put("/api/drivers/V01")
      .send({ ...availability, shiftEnd: "17:00" })
      .expect(200, { data: updated });
    await api.get("/api/drivers/V01").expect(200, { data: updated });
    await api.delete("/api/drivers/V01").expect(200, { data: null });
    await api.get("/api/drivers/V01").expect(404);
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

  it("rejects a 500 m vehicle on write and before Google planning", async () => {
    const input = structuredClone(demoInput);
    const vehicle = { ...input.vehicles[0], lengthM: 500 };
    input.vehicles[0] = vehicle;
    const api = setup(input);
    await api.post("/api/vehicles").send(vehicle).expect(400);
    await api.put(`/api/vehicles/${vehicle.code}`).send(vehicle).expect(400);
    const rejected = await api
      .post("/api/optimization-previews")
      .send({ provider: "google", vehicleCodes: [vehicle.code] })
      .expect(422);
    expect(rejected.body.error.code).toBe("VEHICLE_LENGTH_LIMIT");
  });

  it("sends driver shifts, a driving limit within the availability window, costs, breaks and compatibility to Google", () => {
    const input = structuredClone(demoInput);
    input.orders = input.orders.slice(0, 1);
    input.locations = input.locations.map((location) => ({
      ...location,
      latitude: 45 + location.xKm / 100,
      longitude: 16 + location.yKm / 100,
    }));
    const machine = input.machines.find(
      (candidate) => candidate.code === input.orders[0].machineCode,
    )!;
    machine.transportLengthM = 5;
    machine.requiredEquipment = ["winch"];
    input.vehicles[0] = {
      ...input.vehicles[0],
      driverCode: "D01",
      platformLengthM: 6,
      equipment: ["winch"],
      costPerKm: 2,
      costPerHour: 40,
      availableFrom: "07:30",
      availableUntil: "17:00",
      breakAfterDrivingMinutes: 270,
      breakMinutes: 45,
    };
    const start = "2026-11-26T06:00:00Z";
    const fleet = googleFleet(input, start, [
      {
        code: "D01",
        name: "Driver",
        shiftStart: "08:00",
        shiftEnd: "15:00",
        drivingDate: "2026-11-26",
        drivingMinutes: 120,
      },
    ]);
    const model = googleModel(input, start, fleet);
    expect(model.globalEndTime).toBe("2026-11-26T14:00:00.000Z");
    expect(model.vehicles[0]).toMatchObject({
      startTimeWindows: [
        {
          startTime: "2026-11-26T07:00:00.000Z",
          endTime: "2026-11-26T07:00:00.000Z",
        },
      ],
      endTimeWindows: [
        {
          startTime: "2026-11-26T07:00:00.000Z",
          endTime: "2026-11-26T14:00:00.000Z",
        },
      ],
      travelDurationLimit: { maxDuration: "25200s" },
      breakRule: {
        frequencyConstraints: [
          { minBreakDuration: "2700s", maxInterBreakDuration: "16200s" },
        ],
      },
      costPerKilometer: 2 / 40,
      costPerHour: 1,
    });
    expect(model.shipments[0].allowedVehicleIndices).toEqual([0]);
    machine.transportLengthM = 7;
    expect(googleModel(input, start, fleet).shipments[0]).toMatchObject({
      ignore: true,
    });
  });

  it("selects an available driver and reports alternatives for the whole route", () => {
    const input = structuredClone(demoInput);
    input.vehicles = [
      {
        ...input.vehicles[0],
        driverCodes: ["spent", "primary", "backup", "ends-early"],
      },
    ];
    input.orders = input.orders.slice(0, 1);
    const start = "2026-11-26T07:00:00Z";
    const driver = {
      code: "primary",
      name: "Primary",
      shiftStart: "08:00",
      shiftEnd: "18:00",
      drivingDate: "2026-11-26",
      drivingMinutes: 0,
    };
    const fleet = googleFleet(input, start, [
      {
        ...driver,
        code: "spent",
        name: "Recorded Driver",
        drivingMinutes: 540,
      },
      driver,
      {
        ...driver,
        code: "backup",
        name: "Backup",
        shiftEnd: "16:00",
        drivingMinutes: 300,
      },
      { ...driver, code: "ends-early", shiftEnd: "09:00" },
    ]);
    expect(fleet[0].selected?.code).toBe("primary");
    const result = googleResult(
      input,
      DEFAULT_SETTINGS,
      {
        routes: [
          {
            vehicleStartTime: start,
            vehicleEndTime: "2026-11-26T08:30:00Z",
            visits: [
              { isPickup: true, startTime: "2026-11-26T07:10:00Z" },
              { startTime: "2026-11-26T07:50:00Z" },
            ],
            transitions: Array.from({ length: 3 }, () => ({
              travelDuration: "600s",
              travelDistanceMeters: 10000,
            })),
          },
        ],
      },
      start,
      fleet,
    );
    expect(result.diagnostics.driverAvailability).toEqual([
      {
        vehicleCode: input.vehicles[0].code,
        assignedCount: 4,
        selected: { code: "primary", name: "Primary" },
        alternatives: [
          { code: "spent", name: "Recorded Driver" },
          { code: "backup", name: "Backup" },
        ],
      },
    ]);
  });

  it("assigns distinct drivers across vehicles with overlapping driver lists", () => {
    const input = structuredClone(demoInput);
    const [a, b] = input.vehicles;
    input.vehicles = [
      { ...a, driverCodes: ["D1", "D2"] },
      { ...b, driverCodes: ["D1", "D3"] },
      { ...b, code: "C", driverCodes: ["D1", "D3"] },
    ];
    const drivers = ["D1", "D2", "D3"].map((code) => ({
      code,
      name: code,
      shiftStart: "07:00",
      shiftEnd: "17:00",
      drivingMinutes: 0,
    }));
    const start = "2026-11-26T07:00:00Z";
    const fleet = googleFleet(input, start, drivers);
    expect(fleet.map(({ selected }) => selected?.code)).toEqual([
      "D2",
      "D3",
      "D1",
    ]);

    const oneAvailable = googleFleet(input, start, drivers.slice(0, 1));
    expect(oneAvailable.filter(({ available }) => available)).toHaveLength(1);
    expect(
      oneAvailable.filter(({ selected }) => selected?.code === "D1"),
    ).toHaveLength(1);
  });

  it("rejects Google planning before calling Google if none of the assigned drivers are available", async () => {
    const input = structuredClone(demoInput);
    input.locations = input.locations.map((location) => ({
      ...location,
      latitude: 45 + location.xKm / 100,
      longitude: 16 + location.yKm / 100,
    }));
    input.vehicles[0].driverCodes = ["V01", "V02"];
    const api = setup(input);
    const driver = {
      code: "V01",
      name: "Driver",
      shiftStart: "08:00",
      shiftEnd: "09:30",
      drivingDate: "2026-11-26",
      drivingMinutes: 540,
    };
    await api.post("/api/drivers").send(driver).expect(201);
    await api
      .post("/api/drivers")
      .send({ ...driver, code: "V02", drivingMinutes: 0, shiftEnd: "09:00" })
      .expect(201);
    const selection = {
      provider: "google",
      plannedStartAt: "2026-11-26T09:00:00Z",
    };
    const response = await api
      .post("/api/optimization-previews")
      .send(selection)
      .expect(422);
    expect(response.body.error.code).toBe("NO_AVAILABLE_DRIVERS");
    await api
      .post("/api/optimization-validations/google")
      .send(selection)
      .expect(422);
  });

  it("stores and removes local vehicle photos, rejecting nonlocal requests and invalid files", async () => {
    const api = setup();
    const path = "/api/vehicles/A/photo";
    const photo = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aS4AAAAASUVORK5CYII=",
      "base64",
    );
    await api.get(path).set("Host", "example.test").expect(404);
    await api.get(path).set("Host", "localhost").expect(404);
    await api
      .put(path)
      .set("Host", "localhost")
      .set("Content-Type", "image/png")
      .send(Buffer.from("not an image"))
      .expect(415);
    await api
      .put(path)
      .set("Host", "localhost")
      .set("Content-Type", "image/png")
      .send(photo)
      .expect(200, { data: null });
    const saved = await api
      .get(path)
      .set("Host", "localhost")
      .expect("Content-Type", "image/png")
      .expect(200);
    expect(saved.body).toEqual(photo);
    await api.delete(path).set("Host", "localhost").expect(200, { data: null });
    await api.get(path).set("Host", "localhost").expect(404);
  });

  it("manages vehicles and preserves their details in saved plans", async () => {
    const input = structuredClone(demoInput);
    input.vehicles = [];
    const api = setup(input);
    const vehicle = {
      code: "V99",
      name: "Novo vozilo",
      heightM: 3.25,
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
    await api
      .put("/api/vehicles/V99")
      .send({ ...vehicle, heightM: 0 })
      .expect(400);
    const edited = {
      ...vehicle,
      code: "V100",
      maxPayloadKg: 9500,
      heightM: 3.9,
    };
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

describe("native session and planning API", () => {
  it("rotates bearer sessions and shares saved results with the web client", async () => {
    const app = testHarness().app;
    const native = request(app);
    const tls = { "X-Forwarded-Proto": "https" };
    await native.get("/api/mobile/vehicles").expect(403);
    await native
      .get("/api/mobile/vehicles")
      .set(tls)
      .set("Cookie", accessCookie + "=" + testToken)
      .expect(401);

    const login = await native
      .post("/api/mobile/auth/register")
      .set(tls)
      .send({ username: "mobile-driver", password: testPassword })
      .expect(201);
    expect(login.get("Set-Cookie")).toBeUndefined();
    const first = login.body.data as { access: string; refresh: string };
    const refreshed = await native
      .post("/api/mobile/auth/refresh")
      .set(tls)
      .send({ refresh: first.refresh })
      .expect(200);
    const tokens = refreshed.body.data as typeof first;
    const authorize = { ...tls, Authorization: "Bearer " + tokens.access };
    await native
      .get("/api/mobile/auth/me")
      .set(tls)
      .set("Authorization", "Bearer " + first.access)
      .expect(401);
    await native.get("/api/vehicles").set(authorize).expect(401);
    const catalog = await native
      .get("/api/mobile/vehicles")
      .set(authorize)
      .expect(200);
    expect(catalog.body.data).toEqual(demoInput.vehicles);
    const preview = await native
      .post("/api/mobile/optimization-previews")
      .set(authorize)
      .send({ orderCodes: ["N01"], vehicleCodes: ["A"] })
      .expect(201);
    expect(preview.body.data.completedOrderCount).toBe(1);
    const saved = await native
      .post(
        "/api/mobile/optimization-previews/" + preview.body.data.id + "/save",
      )
      .set(authorize)
      .send({ name: "Mobile plan" })
      .expect(201);
    await native
      .get("/api/optimization-runs/" + saved.body.data.id)
      .set(secure)
      .set("Cookie", accessCookie + "=" + testToken)
      .expect(200);
    await native
      .post("/api/mobile/auth/logout")
      .set(authorize)
      .send({ refresh: tokens.refresh })
      .expect(200);
    await native.get("/api/mobile/vehicles").set(authorize).expect(401);
  });
});
