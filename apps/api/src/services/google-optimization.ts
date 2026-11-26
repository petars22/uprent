import { GoogleAuth } from "google-auth-library";
import { ApiError } from "../middleware/errors.js";
import type { googleModel } from "./google-model.js";
import type { PlanningRepository } from "../repositories/planning.js";
import type { GoogleSolveOutcome } from "@up-rent/shared";

const auth = new GoogleAuth({
  scopes: ["https://www.googleapis.com/auth/cloud-platform"],
});
export async function callGoogle(
  model: ReturnType<typeof googleModel>,
  validateOnly: boolean,
  ledger: Pick<PlanningRepository, "reserveGoogleSolve" | "finishGoogleSolve">,
) {
  const project =
    process.env.GOOGLE_ROUTE_PROJECT_ID?.trim() ||
    process.env.GOOGLE_ROUTE_PROJECT?.trim();
  if (
    !project ||
    (!validateOnly && process.env.GOOGLE_ROUTE_ENABLE_SOLVE !== "true")
  ) {
    throw new ApiError(
      503,
      "GOOGLE_DISABLED",
      "Google optimizacija nije omogućena na poslužitelju.",
    );
  }
  const token = await auth.getAccessToken().catch(() => null);
  if (!token)
    throw new ApiError(
      503,
      "GOOGLE_AUTH",
      "Provjerite Google vjerodajnice na poslužitelju.",
    );
  const solveId = validateOnly
    ? null
    : await ledger.reserveGoogleSolve({
        shipmentCount: model.shipments.length,
        vehicleCount: model.vehicles.length,
        estimatedUnits: model.shipments.filter((shipment) => !shipment.ignore)
          .length,
      });
  if (!validateOnly && !solveId) {
    throw new ApiError(
      429,
      "GOOGLE_MONTHLY_LIMIT",
      "Zahtjev prelazi mjesečni limit od 900 naloga.",
    );
  }
  let outcome: Exclude<GoogleSolveOutcome, "PENDING"> = "UNKNOWN";
  try {
    const response = await fetch(
      `https://routeoptimization.googleapis.com/v1/projects/${encodeURIComponent(project)}:optimizeTours`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          "X-Goog-User-Project": project,
        },
        body: JSON.stringify({
          model,
          considerRoadTraffic: !validateOnly,
          populatePolylines: !validateOnly,
          solvingMode: validateOnly ? "VALIDATE_ONLY" : "DEFAULT_SOLVE",
          timeout: "20s",
        }),
        signal: AbortSignal.timeout(35_000),
      },
    ).catch(() => {
      throw new ApiError(
        502,
        "GOOGLE_REQUEST_FAILED",
        "Google servis nije dostupan.",
      );
    });
    if (!response.ok) {
      if (response.status < 500 && response.status !== 408)
        outcome = "REJECTED";
      throw new ApiError(
        502,
        "GOOGLE_REQUEST_FAILED",
        `Google je odbio zahtjev (HTTP ${response.status}).`,
      );
    }
    const data = await response.json().catch(() => {
      throw new ApiError(
        502,
        "GOOGLE_REQUEST_FAILED",
        "Google je vratio nečitljiv odgovor.",
      );
    });
    if (data.validationErrors?.length) {
      outcome = "REJECTED";
      throw new ApiError(
        422,
        "GOOGLE_VALIDATION_FAILED",
        "Google je pronašao pogreške u modelu.",
        data.validationErrors,
      );
    }
    outcome = "COMPLETED";
    return { data: data as unknown, solveId: solveId ?? undefined };
  } finally {
    if (solveId)
      await ledger
        .finishGoogleSolve(solveId, outcome)
        .catch((error) =>
          console.error(
            "Failed to update Google optimization usage",
            solveId,
            error,
          ),
        );
  }
}
