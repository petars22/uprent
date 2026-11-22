import { demoInput } from "@up-rent/shared/demo";
import { createDatabase } from "./index.js";

const database = createDatabase();
try {
  await database.$transaction(async (tx) => {
    for (const vehicle of demoInput.vehicles) {
      await tx.vehicle.upsert({
        where: { code: vehicle.code },
        create: vehicle,
        update: vehicle,
      });
    }
    const machineIds = new Map<string, string>();
    for (const machine of demoInput.machines) {
      const saved = await tx.machine.upsert({
        where: { code: machine.code },
        create: machine,
        update: machine,
      });
      machineIds.set(saved.code, saved.id);
    }
    const locationIds = new Map<string, string>();
    for (const location of demoInput.locations) {
      const saved = await tx.location.upsert({
        where: { code: location.code },
        create: location,
        update: location,
      });
      locationIds.set(saved.code, saved.id);
    }
    for (const order of demoInput.orders) {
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
  });
  console.log("Seeded the UP RENT demo catalog.");
} finally {
  await database.$disconnect();
}
