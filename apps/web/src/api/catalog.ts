import { queryOptions } from "@tanstack/react-query";
import { createCatalogApi } from "@up-rent/api-client";
import { privateRequest } from "./http-client";
export type {
  CatalogResource,
  CatalogWrites,
  CatalogRecords,
} from "@up-rent/api-client";

export const {
  driversQuery,
  vehiclesQuery,
  machinesQuery,
  locationsQuery,
  ordersQuery,
  saveCatalogRecord,
  deleteCatalogRecord,
} = createCatalogApi(privateRequest, queryOptions);

export function vehiclePhotoUrl(code: string) {
  return `${(import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "")}/vehicles/${encodeURIComponent(code)}/photo`;
}

export function saveVehiclePhoto(code: string, file: File) {
  return privateRequest<null>(
    `/vehicles/${encodeURIComponent(code)}/photo`,
    undefined,
    {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    },
  );
}

export function deleteVehiclePhoto(code: string) {
  return privateRequest<null>(
    `/vehicles/${encodeURIComponent(code)}/photo`,
    undefined,
    { method: "DELETE" },
  );
}
