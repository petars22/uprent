import { demoCatalog, demoDrivers } from "./demo-catalog.js";
import { createDatabase } from "./index.js";

const database = createDatabase();
try {
  await database.$transaction(async (tx) => {
    // Keep concurrent order inserts from claiming a demo code during seeding.
    await tx.$executeRaw`LOCK TABLE "TransportOrder" IN SHARE ROW EXCLUSIVE MODE`;
    for (const vehicle of demoCatalog.vehicles) {
      await tx.vehicle.upsert({
        where: { code: vehicle.code },
        create: vehicle,
        update: vehicle,
      });
    }
    for (const [index, driver] of demoDrivers.entries()) {
      const added = await tx.driver.createMany({
        data: driver,
        skipDuplicates: true,
      });
      if (added.count) {
        await tx.driver.update({
          where: { code: driver.code },
          data: {
            vehicles: { connect: { code: demoCatalog.vehicles[index].code } },
          },
        });
      }
    }
    const machineIds = new Map<string, string>();
    for (const machine of demoCatalog.machines) {
      const saved = await tx.machine.upsert({
        where: { code: machine.code },
        create: machine,
        update: machine,
      });
      machineIds.set(saved.code, saved.id);
    }
    const locationIds = new Map<string, string>();
    await tx.location.updateMany({
      where: { isBase: true },
      data: { isBase: false },
    });
    for (const location of demoCatalog.locations) {
      const saved = await tx.location.upsert({
        where: { code: location.code },
        create: location,
        update: location,
      });
      locationIds.set(saved.code, saved.id);
    }
    for (const order of demoCatalog.orders) {
      const machineId = machineIds.get(order.machineCode);
      const pickupLocationId = locationIds.get(order.pickupLocationCode);
      const deliveryLocationId = locationIds.get(order.deliveryLocationCode);
      if (!machineId || !pickupLocationId || !deliveryLocationId) {
        throw new Error(`Invalid demo reference for ${order.code}`);
      }
      const data = {
        code: order.code,
        machineId,
        pickupLocationId,
        deliveryLocationId,
      };
      await tx.transportOrder.upsert({
        where: { code: order.code },
        create: data,
        update: data,
      });
    }
    await tx.$queryRaw`
      SELECT setval(
        '"TransportOrder_code_seq"'::regclass,
        GREATEST(
          (SELECT last_value FROM "TransportOrder_code_seq"),
          MAX(substring("code" FROM '^N([0-9]{1,18})$')::bigint)
        )
      )
      FROM "TransportOrder"
    `;
  });
  console.log(
    `Seeded ${demoCatalog.vehicles.length} vehicles, ${demoDrivers.length} drivers, ${demoCatalog.machines.length} machines, ${demoCatalog.locations.length} locations, and ${demoCatalog.orders.length} orders.`,
  );
} finally {
  await database.$disconnect();
}
