import { queryOptions } from "@tanstack/react-query";
import type {
  Location,
  Machine,
  NewOrder,
  OrderDetails,
  Vehicle,
} from "@up-rent/shared";
import { jsonPost, privateRequest } from "./http-client";

export const vehiclesQuery = queryOptions({
  queryKey: ["vehicles"],
  queryFn: ({ signal }) => privateRequest<Vehicle[]>("/vehicles", signal),
});
export const machinesQuery = queryOptions({
  queryKey: ["machines"],
  queryFn: ({ signal }) => privateRequest<Machine[]>("/machines", signal),
});
export const locationsQuery = queryOptions({
  queryKey: ["locations"],
  queryFn: ({ signal }) => privateRequest<Location[]>("/locations", signal),
});
export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: ({ signal }) => privateRequest<OrderDetails[]>("/orders", signal),
});
interface CatalogWrites {
  vehicles: Vehicle;
  orders: NewOrder;
  machines: Machine;
  locations: Location;
}

interface CatalogRecords {
  vehicles: Vehicle;
  orders: OrderDetails;
  machines: Machine;
  locations: Location;
}

export type CatalogResource = keyof CatalogWrites;

export function saveCatalogRecord<T extends CatalogResource>(
  resource: T,
  record: CatalogWrites[T],
  code?: string,
) {
  const path =
    code === undefined
      ? `/${resource}`
      : `/${resource}/${encodeURIComponent(code)}`;
  return privateRequest<CatalogRecords[T]>(
    path,
    undefined,
    jsonPost(record, code === undefined ? "POST" : "PUT"),
  );
}

export function deleteCatalogRecord(resource: CatalogResource, code: string) {
  return privateRequest<null>(
    `/${resource}/${encodeURIComponent(code)}`,
    undefined,
    { method: "DELETE" },
  );
}
