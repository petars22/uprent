import type { queryOptions as defineQueryOptions } from "@tanstack/react-query";
import type {
  Driver,
  DriverWrite,
  Location,
  Machine,
  NewOrder,
  OrderDetails,
  Vehicle,
  VehicleWrite,
} from "@up-rent/shared";
import { jsonPost, type RequestClient } from "./http";

export interface CatalogWrites {
  drivers: DriverWrite;
  vehicles: VehicleWrite;
  orders: NewOrder;
  machines: Machine;
  locations: Location;
}

export interface CatalogRecords {
  drivers: Driver;
  vehicles: Vehicle;
  orders: OrderDetails;
  machines: Machine;
  locations: Location;
}

export type CatalogResource = keyof CatalogWrites;

export function createCatalogApi(
  privateRequest: RequestClient,
  queryOptions: typeof defineQueryOptions,
) {
  const driversQuery = queryOptions({
    queryKey: ["drivers"],
    queryFn: ({ signal }) => privateRequest<Driver[]>("/drivers", signal),
  });
  const vehiclesQuery = queryOptions({
    queryKey: ["vehicles"],
    queryFn: ({ signal }) => privateRequest<Vehicle[]>("/vehicles", signal),
  });
  const machinesQuery = queryOptions({
    queryKey: ["machines"],
    queryFn: ({ signal }) => privateRequest<Machine[]>("/machines", signal),
  });
  const locationsQuery = queryOptions({
    queryKey: ["locations"],
    queryFn: ({ signal }) => privateRequest<Location[]>("/locations", signal),
  });
  const ordersQuery = queryOptions({
    queryKey: ["orders"],
    queryFn: ({ signal }) => privateRequest<OrderDetails[]>("/orders", signal),
  });
  function saveCatalogRecord<T extends CatalogResource>(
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

  function deleteCatalogRecord(resource: CatalogResource, code: string) {
    return privateRequest<null>(
      `/${resource}/${encodeURIComponent(code)}`,
      undefined,
      { method: "DELETE" },
    );
  }
  return {
    driversQuery,
    vehiclesQuery,
    machinesQuery,
    locationsQuery,
    ordersQuery,
    saveCatalogRecord,
    deleteCatalogRecord,
  };
}
