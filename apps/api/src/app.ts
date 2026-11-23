import express, { Router } from "express";
import { z } from "zod";
import {
  locationWriteSchema,
  machineWriteSchema,
  newOrderSchema,
  optimizationRequestSchema,
  saveOptimizationSchema,
  vehicleWriteSchema,
} from "@up-rent/shared";
import { ApiError, handleError } from "./middleware/errors.js";
import { authRouter, requireAuth, secureRequests } from "./middleware/auth.js";
import type { AuthRepository } from "./repositories/auth.js";
import type { PlanningRepository } from "./repositories/planning.js";
import { authService } from "./services/auth.js";
import { planningService } from "./services/planning.js";

function catalogRoutes<T, Item extends { code: string }>(
  api: Router,
  path: string,
  list: () => Promise<Item[]>,
  schema: z.ZodType<T>,
  save: (data: T, code?: string) => Promise<Item>,
  remove: (code: string) => Promise<void>,
) {
  api.get(path, async (_request, response) => {
    response.json({ data: await list() });
  });
  api.get(`${path}/:code`, async (request, response) => {
    const record = (await list()).find(
      ({ code }) => code === request.params.code,
    );
    if (!record) throw new ApiError(404, "NOT_FOUND", "Zapis nije pronađen.");
    response.json({ data: record });
  });
  api.post(path, async (request, response) => {
    response.status(201).json({ data: await save(schema.parse(request.body)) });
  });
  api.put(`${path}/:code`, async (request, response) => {
    response.json({
      data: await save(schema.parse(request.body), request.params.code),
    });
  });
  api.delete(`${path}/:code`, async (request, response) => {
    await remove(request.params.code);
    response.json({ data: null });
  });
}

export function createApp(
  repository: PlanningRepository,
  authRepository: AuthRepository,
  allowedOrigins = ["https://localhost:5173", "https://localhost:4173"],
) {
  const app = express();
  const api = Router();
  const service = planningService(repository);
  const auth = authService(authRepository);
  app.disable("x-powered-by");
  app.set("trust proxy", "loopback");

  api.get("/health", (_request, response) => {
    response.json({ data: { status: "ok" } });
  });
  api.use(secureRequests(allowedOrigins));
  api.use(express.json({ limit: "16kb" }));
  api.use("/auth", authRouter(auth));
  api.use(requireAuth(auth));
  catalogRoutes(
    api,
    "/vehicles",
    async () => (await service.catalog()).vehicles,
    vehicleWriteSchema,
    repository.saveVehicle,
    repository.deleteVehicle,
  );
  catalogRoutes(
    api,
    "/machines",
    async () => (await service.catalog()).machines,
    machineWriteSchema,
    repository.saveMachine,
    repository.deleteMachine,
  );
  catalogRoutes(
    api,
    "/locations",
    async () => (await service.catalog()).locations,
    locationWriteSchema,
    repository.saveLocation,
    repository.deleteLocation,
  );
  catalogRoutes(
    api,
    "/orders",
    service.orders,
    newOrderSchema,
    service.saveOrder,
    repository.deleteOrder,
  );
  api.get("/optimization-runs", async (_request, response) => {
    response.json({ data: await service.listRuns() });
  });
  api.get("/optimization-runs/:id", async (request, response) => {
    const id = z.uuid().parse(request.params.id);
    response.json({ data: await service.getRun(id) });
  });
  api.delete("/optimization-runs/:id", async (request, response) => {
    const id = z.uuid().parse(request.params.id);
    await service.deleteRun(id);
    response.json({ data: null });
  });
  api.post("/optimization-runs", async (request, response) => {
    const { orderCodes, vehicleCodes, plannedStartAt, ...settings } =
      optimizationRequestSchema.parse(
        request.body === undefined ? {} : request.body,
      );
    response.status(201).json({
      data: await service.createRun(settings, {
        orderCodes,
        vehicleCodes,
        plannedStartAt,
      }),
    });
  });
  api.post("/optimization-previews", async (request, response) => {
    const { orderCodes, vehicleCodes, plannedStartAt, ...settings } =
      optimizationRequestSchema.parse(
        request.body === undefined ? {} : request.body,
      );
    const preview = await service.createPreview(
      response.locals.userId,
      settings,
      { orderCodes, vehicleCodes, plannedStartAt },
    );
    response.status(201).json({ data: preview });
  });
  api.get("/optimization-previews/:id", (request, response) => {
    const id = z.uuid().parse(request.params.id);
    response.json({ data: service.getPreview(response.locals.userId, id) });
  });
  api.post("/optimization-previews/:id/save", async (request, response) => {
    const id = z.uuid().parse(request.params.id);
    const { name } = saveOptimizationSchema.parse(request.body);
    const run = await service.savePreview(response.locals.userId, id, name);
    response.status(201).json({ data: run });
  });

  app.use("/api", api);
  app.use((_request, _response, next) =>
    next(new ApiError(404, "NOT_FOUND", "Traženi endpoint nije pronađen.")),
  );
  app.use(handleError);
  return app;
}
