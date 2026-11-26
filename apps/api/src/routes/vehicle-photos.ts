import { MAX_VEHICLE_PHOTO_BYTES } from "@up-rent/shared";
import express, { Router } from "express";
import { ApiError } from "../middleware/errors.js";
import type { PlanningRepository } from "../repositories/planning.js";

function imageType(bytes: Buffer) {
  if (bytes.length < 12) return undefined;
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))
    return "image/jpeg";
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "image/png";
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return "image/webp";
  return undefined;
}

export function vehiclePhotoRoutes(
  repository: PlanningRepository,
  mobileDevHost?: string,
) {
  const router = Router();
  const path = "/vehicles/:code/photo";
  router.all(path, (request, _response, next) => {
    const local = mobileDevHost
      ? request.method === "GET" && request.hostname === mobileDevHost
      : ["localhost", "127.0.0.1", "[::1]", "::1"].includes(request.hostname);
    if (process.env.NODE_ENV === "production" || !local)
      return next(
        new ApiError(404, "NOT_FOUND", "Traženi endpoint nije pronađen."),
      );
    next();
  });
  router.get(path, async (request, response) => {
    const photo = await repository.getVehiclePhoto(request.params.code);
    if (!photo)
      throw new ApiError(404, "NOT_FOUND", "Fotografija nije pronađena.");
    response
      .set("Cache-Control", "private, no-cache")
      .set("X-Content-Type-Options", "nosniff")
      .type(photo.mimeType)
      .send(Buffer.from(photo.bytes));
  });
  router.put(
    path,
    express.raw({ type: "*/*", limit: MAX_VEHICLE_PHOTO_BYTES }),
    async (request, response) => {
      const mimeType = Buffer.isBuffer(request.body)
        ? imageType(request.body)
        : undefined;
      if (!mimeType || !request.is(mimeType))
        throw new ApiError(
          415,
          "INVALID_VEHICLE_PHOTO",
          "Odaberite valjanu JPEG, PNG ili WebP fotografiju.",
        );
      await repository.saveVehiclePhoto(request.params.code, {
        bytes: Uint8Array.from(request.body),
        mimeType,
      });
      response.json({ data: null });
    },
  );
  router.delete(path, async (request, response) => {
    await repository.deleteVehiclePhoto(request.params.code);
    response.json({ data: null });
  });
  return router;
}
