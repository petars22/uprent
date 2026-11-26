import { Prisma, type PrismaClient } from "@up-rent/database";
import {
  DEFAULT_RULES,
  GOOGLE_APP_SHIPMENT_LIMIT,
  driverSchema,
  locationSchema,
  machineSchema,
  vehicleSchema,
  type Diagnostics,
  type NewOrder,
  type OptimizationResult,
  type OptimizationSettings,
  type RunSummary,
  type SavedRun,
} from "@up-rent/shared";
import { ApiError } from "../middleware/errors.js";
import type { CatalogSnapshot, PlanningRepository } from "./planning.js";
import { googleBillingMonth } from "../services/google-analytics.js";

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

const vehicleDriver = {
  drivers: { select: { code: true }, orderBy: { code: "asc" } },
  photo: { select: { updatedAt: true } },
} as const;
function catalogVehicle(
  record: Prisma.VehicleGetPayload<{ include: typeof vehicleDriver }>,
) {
  return vehicleSchema.parse({
    ...record,
    driverCode: record.drivers[0]?.code ?? null,
    driverCodes: record.drivers.map(({ code }) => code),
    photoUpdatedAt: record.photo?.updatedAt.toISOString(),
  });
}

function summary(
  run: Pick<
    RunRecord,
    | "id"
    | "name"
    | "plannedStartAt"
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
    name: run.name,
    plannedStartAt: run.plannedStartAt?.toISOString() ?? null,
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
        elapsedMinutes:
          (route.stops.length
            ? route.stops.at(-1)!.departureMinutes -
              route.stops[0].arrivalMinutes
            : undefined) ?? route.drivingMinutes + route.serviceMinutes,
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

function baseRequired() {
  return new ApiError(
    409,
    "BASE_REQUIRED",
    "Najprije označite drugu lokaciju kao bazu.",
  );
}

async function writeCatalog<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case "P2002":
          throw new ApiError(409, "DUPLICATE_CODE", "Ta oznaka već postoji.");
        case "P2003":
          throw new ApiError(
            409,
            "IN_USE",
            "Zapis se koristi u transportnom nalogu.",
          );
        case "P2025":
          throw new ApiError(404, "NOT_FOUND", "Zapis nije pronađen.");
        case "P2034":
          throw new ApiError(
            409,
            "CONCURRENT_CHANGE",
            "Podaci su se promijenili. Pokušajte ponovno.",
          );
      }
    }
    throw error;
  }
}

export function prismaPlanningRepository(
  database: PrismaClient,
): PlanningRepository {
  const serializable = {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  };
  async function saveOrder(selection: NewOrder, code?: string) {
    return writeCatalog(async () => {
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
            (location) => location.code === selection.pickupLocationCode,
          );
          const delivery = locations.find(
            (location) => location.code === selection.deliveryLocationCode,
          );
          if (!machine || !pickup || !delivery) return null;
          const data = {
            machineId: machine.id,
            pickupLocationId: pickup.id,
            deliveryLocationId: delivery.id,
          };
          const order =
            code === undefined
              ? await tx.transportOrder.create({ data })
              : await tx.transportOrder.update({ where: { code }, data });
          return {
            ...selection,
            code: order.code,
            machine: machineSchema.parse(machine),
            pickupLocation: locationSchema.parse(pickup),
            deliveryLocation: locationSchema.parse(delivery),
          };
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2003"
        )
          return null;
        throw error;
      }
    });
  }

  return {
    async reserveGoogleSolve(request) {
      const count = request.shipmentCount;
      if (
        !Number.isSafeInteger(count) ||
        count < 1 ||
        count > GOOGLE_APP_SHIPMENT_LIMIT
      )
        return null;
      const month = googleBillingMonth();
      return database.$transaction(async (tx) => {
        const changed = await tx.$executeRaw`
        INSERT INTO "GoogleOptimizationUsage" ("month", "shipments")
        VALUES (${month}, ${count})
        ON CONFLICT ("month") DO UPDATE
        SET "shipments" = "GoogleOptimizationUsage"."shipments" + EXCLUDED."shipments"
        WHERE "GoogleOptimizationUsage"."shipments" + EXCLUDED."shipments" <= ${GOOGLE_APP_SHIPMENT_LIMIT}`;
        if (changed !== 1) return null;
        const { id } = await tx.googleOptimizationRequest.create({
          data: { ...request, month },
          select: { id: true },
        });
        return id;
      });
    },
    async finishGoogleSolve(id, outcome) {
      await database.googleOptimizationRequest.update({
        where: { id },
        data: { outcome },
      });
    },
    async readGoogleUsage(month) {
      const [usage, months, requests] = await database.$transaction(
        [
          database.googleOptimizationUsage.findUnique({ where: { month } }),
          database.googleOptimizationUsage.findMany({
            select: { month: true },
            orderBy: { month: "desc" },
            take: 24,
          }),
          database.googleOptimizationRequest.findMany({
            where: { month },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
              id: true,
              createdAt: true,
              shipmentCount: true,
              vehicleCount: true,
              estimatedUnits: true,
              outcome: true,
              run: { select: { id: true, name: true } },
            },
          }),
        ],
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );
      return {
        reservedShipments: usage?.shipments ?? 0,
        months: months.map((row) => row.month),
        requests: requests.map((request) => ({
          ...request,
          createdAt: request.createdAt.toISOString(),
        })),
      };
    },
    async readCatalog() {
      const { vehicles, machines, locations, orders } =
        await database.$transaction(
          async (tx) => {
            const vehicles = await tx.vehicle.findMany({
              orderBy: { code: "asc" },
              include: vehicleDriver,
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
          vehicles: vehicles.map(catalogVehicle),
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

    createOrder: (selection) => saveOrder(selection),
    updateOrder: (code, selection) => saveOrder(selection, code),
    async deleteOrder(code) {
      await writeCatalog(() =>
        database.transportOrder.delete({ where: { code } }),
      );
    },
    async saveVehicle({ driverCode, driverCodes, ...data }, code) {
      const vehicle = await writeCatalog(() =>
        database.$transaction(async (tx) => {
          const codes =
            driverCodes ??
            (driverCode === undefined
              ? undefined
              : driverCode
                ? [driverCode]
                : []);
          const drivers = codes?.length
            ? await tx.driver.findMany({
                where: { code: { in: codes } },
                select: { id: true },
              })
            : [];
          if (codes && codes.length !== drivers.length)
            throw new ApiError(422, "DRIVER_NOT_FOUND", "Vozač nije pronađen.");
          const ids = drivers.map(({ id }) => ({ id }));
          return code === undefined
            ? tx.vehicle.create({
                data: { ...data, drivers: { connect: ids } },
                include: vehicleDriver,
              })
            : tx.vehicle.update({
                where: { code },
                data: {
                  ...data,
                  drivers: codes === undefined ? undefined : { set: ids },
                },
                include: vehicleDriver,
              });
        }, serializable),
      );
      return catalogVehicle(vehicle);
    },
    async deleteVehicle(code) {
      await writeCatalog(() => database.vehicle.delete({ where: { code } }));
    },
    getVehiclePhoto(code) {
      return database.vehiclePhoto.findFirst({
        where: { vehicle: { code } },
        select: { bytes: true, mimeType: true },
      });
    },
    async saveVehiclePhoto(code, photo) {
      await writeCatalog(() =>
        database.vehicle.update({
          where: { code },
          data: { photo: { upsert: { create: photo, update: photo } } },
        }),
      );
    },
    async deleteVehiclePhoto(code) {
      await database.vehiclePhoto.deleteMany({ where: { vehicle: { code } } });
    },
    async listDrivers() {
      const records = await database.driver.findMany({
        orderBy: { code: "asc" },
      });
      return records.map((record) => driverSchema.parse(record));
    },
    async saveDriver(data, code) {
      const record = await writeCatalog(() =>
        code === undefined
          ? database.driver.create({
              data: { ...data, drivingMinutes: data.drivingMinutes ?? 0 },
            })
          : database.driver.update({ where: { code }, data }),
      );
      return driverSchema.parse(record);
    },
    async deleteDriver(code) {
      await writeCatalog(() => database.driver.delete({ where: { code } }));
    },
    async saveMachine(data, code) {
      const machine = await writeCatalog(() =>
        code === undefined
          ? database.machine.create({ data })
          : database.machine.update({ where: { code }, data }),
      );
      return machineSchema.parse(machine);
    },
    async deleteMachine(code) {
      await writeCatalog(() => database.machine.delete({ where: { code } }));
    },
    async saveLocation(data, code) {
      const location = await writeCatalog(() =>
        database.$transaction(async (tx) => {
          if (data.isBase) {
            await tx.location.updateMany({
              where: { isBase: true },
              data: { isBase: false },
            });
          } else if (code !== undefined) {
            const current = await tx.location.findUnique({ where: { code } });
            if (current?.isBase) throw baseRequired();
          }
          return code === undefined
            ? tx.location.create({ data })
            : tx.location.update({ where: { code }, data });
        }, serializable),
      );
      return locationSchema.parse(location);
    },
    async deleteLocation(code) {
      await writeCatalog(() =>
        database.$transaction(async (tx) => {
          const location = await tx.location.findUnique({ where: { code } });
          if (location?.isBase) throw baseRequired();
          await tx.location.delete({ where: { code } });
        }, serializable),
      );
    },

    async saveRun({ input, references }, result: OptimizationResult, metadata) {
      const run = await database.optimizationRun.create({
        data: {
          name: metadata.name,
          plannedStartAt: new Date(metadata.plannedStartAt),
          algorithm: result.algorithm,
          googleRequest: metadata.googleSolveId
            ? { connect: { id: metadata.googleSolveId } }
            : undefined,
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
          name: true,
          plannedStartAt: true,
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

    async deleteRun(id) {
      const { count } = await database.optimizationRun.deleteMany({
        where: { id },
      });
      return count === 1;
    },
  };
}
