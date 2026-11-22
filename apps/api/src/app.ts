import express, { Router } from "express";
import { z } from "zod";
import { newOrderSchema, optimizationSettingsSchema } from "@up-rent/shared";
import { ApiError, handleError } from "./middleware/errors.js";
import { authRouter, requireAuth, secureRequests } from "./middleware/auth.js";
import type { AuthRepository } from "./repositories/auth.js";
import type { PlanningRepository } from "./repositories/planning.js";
import { authService } from "./services/auth.js";
import { planningService } from "./services/planning.js";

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
  for (const key of ["vehicles", "machines", "locations"] as const) {
    api.get(`/${key}`, async (_request, response) => {
      const input = await service.catalog();
      response.json({ data: input[key] });
    });
  }
  api.get("/orders", async (_request, response) => {
    response.json({ data: await service.orders() });
  });
  api.post("/orders", async (request, response) => {
    const selection = newOrderSchema.parse(request.body);
    response.status(201).json({ data: await service.createOrder(selection) });
  });
  api.get("/optimization-runs", async (_request, response) => {
    response.json({ data: await service.listRuns() });
  });
  api.get("/optimization-runs/:id", async (request, response) => {
    const id = z.uuid().parse(request.params.id);
    response.json({ data: await service.getRun(id) });
  });
  api.post("/optimization-runs", async (request, response) => {
    const settings = optimizationSettingsSchema.parse(
      request.body === undefined ? {} : request.body,
    );
    response.status(201).json({ data: await service.createRun(settings) });
  });

  app.use("/api", api);
  app.use((_request, _response, next) =>
    next(new ApiError(404, "NOT_FOUND", "Traženi endpoint nije pronađen.")),
  );
  app.use(handleError);
  return app;
}
