import express, { Router } from "express";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import {
  driverWriteSchema,
  locationWriteSchema,
  machineWriteSchema,
  newOrderSchema,
  optimizationRequestSchema,
  saveOptimizationSchema,
  vehicleWriteSchema,
} from "@up-rent/shared";
import { ApiError, handleError } from "./middleware/errors.js";
import {
  authRouter,
  credentialRateLimit,
  nativeAuthRouter,
  requireAuth,
  requireNativeAuth,
  secureRequests,
} from "./middleware/auth.js";
import type { AuthRepository } from "./repositories/auth.js";
import type { PlanningRepository } from "./repositories/planning.js";
import { authService } from "./services/auth.js";
import { planningService } from "./services/planning.js";
import { vehiclePhotoRoutes } from "./routes/vehicle-photos.js";
import {
  googleBillingMonth,
  summarizeGoogleUsage,
} from "./services/google-analytics.js";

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
  mobileDevHost?: string,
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
  const planning = Router();
  planning.get("/google-analytics", async (request, response) => {
    const month =
      z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional()
        .parse(request.query.month) ?? googleBillingMonth();
    response.json({
      data: summarizeGoogleUsage(
        month,
        await repository.readGoogleUsage(month),
      ),
    });
  });
  api.get("/google-map", async (request, response) => {
    const lang = request.query.lang === "en" ? "en" : "hr";
    const key = process.env.GOOGLE_MAPS_BROWSER_KEY;
    response.set("Cache-Control", "no-store");
    response.set(
      "Content-Security-Policy",
      "frame-ancestors 'self' " + allowedOrigins.join(" "),
    );
    if (!key) {
      response
        .status(503)
        .type("text")
        .send(
          lang === "hr"
            ? "Postavite GOOGLE_MAPS_BROWSER_KEY na poslužitelju."
            : "Set GOOGLE_MAPS_BROWSER_KEY on the server.",
        );
      return;
    }
    const page = await readFile(
      new URL("../public/google-map.html", import.meta.url),
      "utf8",
    );
    response
      .type("html")
      .send(
        page
          .replace("__KEY__", encodeURIComponent(key))
          .replaceAll("__LANG__", lang),
      );
  });
  catalogRoutes(
    planning,
    "/drivers",
    repository.listDrivers,
    driverWriteSchema,
    repository.saveDriver,
    repository.deleteDriver,
  );
  catalogRoutes(
    planning,
    "/vehicles",
    async () => (await service.catalog()).vehicles,
    vehicleWriteSchema,
    repository.saveVehicle,
    repository.deleteVehicle,
  );
  catalogRoutes(
    planning,
    "/machines",
    async () => (await service.catalog()).machines,
    machineWriteSchema,
    repository.saveMachine,
    repository.deleteMachine,
  );
  catalogRoutes(
    planning,
    "/locations",
    async () => (await service.catalog()).locations,
    locationWriteSchema,
    repository.saveLocation,
    repository.deleteLocation,
  );
  catalogRoutes(
    planning,
    "/orders",
    service.orders,
    newOrderSchema,
    service.saveOrder,
    repository.deleteOrder,
  );
  planning.get("/optimization-runs", async (_request, response) => {
    response.json({ data: await service.listRuns() });
  });
  planning.get("/optimization-runs/:id", async (request, response) => {
    const id = z.uuid().parse(request.params.id);
    response.json({ data: await service.getRun(id) });
  });
  planning.delete("/optimization-runs/:id", async (request, response) => {
    const id = z.uuid().parse(request.params.id);
    await service.deleteRun(id);
    response.json({ data: null });
  });
  planning.post("/optimization-runs", async (request, response) => {
    const { orderCodes, vehicleCodes, plannedStartAt, provider, ...settings } =
      optimizationRequestSchema.parse(
        request.body === undefined ? {} : request.body,
      );
    response.status(201).json({
      data: await service.createRun(settings, {
        provider,
        orderCodes,
        vehicleCodes,
        plannedStartAt,
      }),
    });
  });
  planning.post(
    "/optimization-validations/google",
    async (request, response) => {
      response.json({
        data: await service.validateGoogle(
          optimizationRequestSchema.parse(request.body),
        ),
      });
    },
  );
  planning.post("/optimization-previews", async (request, response) => {
    const { orderCodes, vehicleCodes, plannedStartAt, provider, ...settings } =
      optimizationRequestSchema.parse(
        request.body === undefined ? {} : request.body,
      );
    const preview = await service.createPreview(
      response.locals.userId,
      settings,
      { orderCodes, vehicleCodes, plannedStartAt, provider },
    );
    response.status(201).json({ data: preview });
  });
  planning.get("/optimization-previews/:id", (request, response) => {
    const id = z.uuid().parse(request.params.id);
    response.json({ data: service.getPreview(response.locals.userId, id) });
  });
  planning.post(
    "/optimization-previews/:id/save",
    async (request, response) => {
      const id = z.uuid().parse(request.params.id);
      const { name } = saveOptimizationSchema.parse(request.body);
      const run = await service.savePreview(response.locals.userId, id, name);
      response.status(201).json({ data: run });
    },
  );

  const credentials = credentialRateLimit();
  const native = Router();
  native.use(secureRequests(undefined, mobileDevHost));
  native.use(express.json({ limit: "16kb" }));
  native.use("/auth", nativeAuthRouter(auth, credentials));
  native.use(requireNativeAuth(auth));
  if (mobileDevHost) native.use(vehiclePhotoRoutes(repository, mobileDevHost));
  native.use(planning);
  native.use((_request, _response, next) =>
    next(new ApiError(404, "NOT_FOUND", "Traženi endpoint nije pronađen.")),
  );
  api.use("/mobile", native);
  api.use(secureRequests(allowedOrigins));
  api.use(express.json({ limit: "16kb" }));
  api.use("/auth", authRouter(auth, credentials));
  api.use(requireAuth(auth), vehiclePhotoRoutes(repository), planning);
  app.use("/api", api);
  app.use((_request, _response, next) =>
    next(new ApiError(404, "NOT_FOUND", "Traženi endpoint nije pronađen.")),
  );
  app.use(handleError);
  return app;
}
