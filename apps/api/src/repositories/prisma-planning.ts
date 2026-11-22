import { Prisma, type PrismaClient } from "@up-rent/database";
import {
  DEFAULT_RULES,
  locationSchema,
  machineSchema,
  vehicleSchema,
  type Diagnostics,
  type OptimizationResult,
  type OptimizationSettings,
  type RunSummary,
  type SavedRun,
} from "@up-rent/shared";
import type { CatalogSnapshot, PlanningRepository } from "./planning.js";

const runInclude = {
  routes: {
    include: {
      stops: {
        orderBy: { sequence: "asc" },
        include: { actions: { orderBy: { sequence: "asc" } } },
      },
    },
  },
  unassignedOrders: true,
} satisfies Prisma.OptimizationRunInclude;

type RunRecord = Prisma.OptimizationRunGetPayload<{
  include: typeof runInclude;
}>;

function summary(
  run: Pick<
    RunRecord,
    | "id"
    | "createdAt"
    | "algorithm"
    | "status"
    | "totalDistanceTenths"
    | "completedOrderCount"
    | "inputOrderCount"
  >,
): RunSummary {
  return {
    id: run.id,
    createdAt: run.createdAt.toISOString(),
    algorithm: run.algorithm,
    status: run.status,
    totalDistanceKm: run.totalDistanceTenths / 10,
    completedOrderCount: run.completedOrderCount,
    inputOrderCount: run.inputOrderCount,
  };
}

function byRecord<T extends { id: string; code: string }>(records: T[]) {
  return Object.fromEntries(records.map(({ code, id }) => [code, id]));
}

function reverse(references: Record<string, string>) {
  return new Map(Object.entries(references).map(([code, id]) => [id, code]));
}

function requireCode(codes: Map<string, string>, id: string) {
  const code = codes.get(id);
  if (code === undefined) throw new Error("Missing saved catalog reference");
  return code;
}

function detail(run: RunRecord): SavedRun {
  // These JSON columns are written together by saveRun before the run is exposed.
  const { input, references } = run.inputSnapshot as unknown as CatalogSnapshot;
  const vehicles = reverse(references.vehicles);
  const locations = reverse(references.locations);
  const orders = reverse(references.orders);
  return {
    ...summary(run),
    input,
    settings: run.settings as unknown as OptimizationSettings,
    diagnostics: run.diagnostics as unknown as Diagnostics,
    routes: run.routes
      .map((route) => ({
        vehicleCode: requireCode(vehicles, route.vehicleId),
        totalDistanceKm: route.totalDistanceTenths / 10,
        drivingMinutes: route.drivingMinutes,
        serviceMinutes: route.serviceMinutes,
        elapsedMinutes: route.drivingMinutes + route.serviceMinutes,
        completedOrderCount: route.completedOrderCount,
        stops: route.stops.map((stop) => ({
          sequence: stop.sequence,
          locationCode: requireCode(locations, stop.locationId),
          distanceFromPreviousKm: stop.distanceFromPreviousTenths / 10,
          cumulativeDistanceKm: stop.cumulativeDistanceTenths / 10,
          arrivalMinutes: stop.arrivalMinutes,
          departureMinutes: stop.departureMinutes,
          actions: stop.actions.map((action) => ({
            sequence: action.sequence,
            orderCode: requireCode(orders, action.transportOrderId),
            actionType: action.actionType,
            loadKgAfter: action.loadKgAfter,
            machineCountAfter: action.machineCountAfter,
          })),
        })),
      }))
      .sort((a, b) =>
        a.vehicleCode < b.vehicleCode
          ? -1
          : Number(a.vehicleCode > b.vehicleCode),
      ),
    unassignedOrders: run.unassignedOrders
      .map((order) => ({
        orderCode: requireCode(orders, order.transportOrderId),
        reasonCode: order.reasonCode,
        explanation: order.explanation,
      }))
      .sort((a, b) =>
        a.orderCode < b.orderCode ? -1 : Number(a.orderCode > b.orderCode),
      ),
  };
}

export function prismaPlanningRepository(
  database: PrismaClient,
): PlanningRepository {
  return {
    async readCatalog() {
      const { vehicles, machines, locations, orders } =
        await database.$transaction(
          async (tx) => {
            const vehicles = await tx.vehicle.findMany({
              orderBy: { code: "asc" },
            });
            const machines = await tx.machine.findMany({
              orderBy: { code: "asc" },
            });
            const locations = await tx.location.findMany({
              orderBy: { code: "asc" },
            });
            const orders = await tx.transportOrder.findMany({
              orderBy: { code: "asc" },
            });
            return { vehicles, machines, locations, orders };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
        );
      const machineCodes = new Map(machines.map(({ id, code }) => [id, code]));
      const locationCodes = new Map(
        locations.map(({ id, code }) => [id, code]),
      );
      return {
        input: {
          vehicles: vehicles.map((vehicle) => vehicleSchema.parse(vehicle)),
          machines: machines.map((machine) => machineSchema.parse(machine)),
          locations: locations.map((location) =>
            locationSchema.parse(location),
          ),
          orders: orders.map((order) => ({
            code: order.code,
            machineCode: requireCode(machineCodes, order.machineId),
            pickupLocationCode: requireCode(
              locationCodes,
              order.pickupLocationId,
            ),
            deliveryLocationCode: requireCode(
              locationCodes,
              order.deliveryLocationId,
            ),
          })),
          rules: DEFAULT_RULES,
        },
        references: {
          vehicles: byRecord(vehicles),
          locations: byRecord(locations),
          orders: byRecord(orders),
        },
      };
    },

    async createOrder(selection) {
      try {
        return await database.$transaction(async (tx) => {
          const machine = await tx.machine.findUnique({
            where: { code: selection.machineCode },
          });
          const locations = await tx.location.findMany({
            where: {
              code: {
                in: [
                  selection.pickupLocationCode,
                  selection.deliveryLocationCode,
                ],
              },
            },
          });
          const pickup = locations.find(
            ({ code }) => code === selection.pickupLocationCode,
          );
          const delivery = locations.find(
            ({ code }) => code === selection.deliveryLocationCode,
          );
          if (!machine || !pickup || !delivery) return null;

          const order = await tx.transportOrder.create({
            data: {
              machineId: machine.id,
              pickupLocationId: pickup.id,
              deliveryLocationId: delivery.id,
            },
            select: { code: true },
          });
          return {
            ...order,
            ...selection,
            machine: machineSchema.parse(machine),
            pickupLocation: locationSchema.parse(pickup),
            deliveryLocation: locationSchema.parse(delivery),
          };
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2003"
        ) {
          return null;
        }
        throw error;
      }
    },

    async saveRun({ input, references }, result: OptimizationResult) {
      const run = await database.optimizationRun.create({
        data: {
          algorithm: result.algorithm,
          status: result.status,
          totalDistanceTenths: Math.round(result.totalDistanceKm * 10),
          completedOrderCount: result.completedOrderCount,
          inputOrderCount: result.inputOrderCount,
          settings: { ...result.settings },
          diagnostics: { ...result.diagnostics },
          inputSnapshot: { input, references },
          routes: {
            create: result.routes.map((route) => ({
              vehicleId: references.vehicles[route.vehicleCode],
              totalDistanceTenths: Math.round(route.totalDistanceKm * 10),
              drivingMinutes: route.drivingMinutes,
              serviceMinutes: route.serviceMinutes,
              completedOrderCount: route.completedOrderCount,
              stops: {
                create: route.stops.map((stop) => ({
                  sequence: stop.sequence,
                  locationId: references.locations[stop.locationCode],
                  distanceFromPreviousTenths: Math.round(
                    stop.distanceFromPreviousKm * 10,
                  ),
                  cumulativeDistanceTenths: Math.round(
                    stop.cumulativeDistanceKm * 10,
                  ),
                  arrivalMinutes: stop.arrivalMinutes,
                  departureMinutes: stop.departureMinutes,
                  actions: {
                    createMany: {
                      data: stop.actions.map(({ orderCode, ...action }) => ({
                        ...action,
                        transportOrderId: references.orders[orderCode],
                      })),
                    },
                  },
                })),
              },
            })),
          },
          unassignedOrders: {
            createMany: {
              data: result.unassignedOrders.map(({ orderCode, ...order }) => ({
                ...order,
                transportOrderId: references.orders[orderCode],
              })),
            },
          },
        },
        include: runInclude,
      });
      return detail(run);
    },

    async listRuns() {
      const runs = await database.optimizationRun.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          createdAt: true,
          algorithm: true,
          status: true,
          totalDistanceTenths: true,
          completedOrderCount: true,
          inputOrderCount: true,
        },
      });
      return runs.map(summary);
    },

    async getRun(id) {
      const run = await database.optimizationRun.findUnique({
        where: { id },
        include: runInclude,
      });
      return run ? detail(run) : null;
    },
  };
}
