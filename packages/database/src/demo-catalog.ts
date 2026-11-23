import type { PlanningInput } from "@up-rent/shared";
import { demoInput } from "@up-rent/shared/demo";

export const demoCatalog: PlanningInput = {
  ...demoInput,
  vehicles: [
    ...demoInput.vehicles,
    { code: "C", name: "Kamion C", maxPayloadKg: 5000, maxMachineCount: 2 },
  ],
  machines: [...demoInput.machines, { code: "M11", weightKg: 20_000 }],
  locations: [
    ...demoInput.locations,
    { code: "L10", name: "Lokacija 10", xKm: 2000, yKm: 1000, isBase: false },
  ],
  orders: [
    ...demoInput.orders,
    // Preserve this legacy order from before new orders required distinct locations.
    {
      code: "N11",
      machineCode: "M01",
      pickupLocationCode: "L2",
      deliveryLocationCode: "L2",
    },
    {
      code: "N15",
      machineCode: "M11",
      pickupLocationCode: "L1",
      deliveryLocationCode: "L3",
    },
    {
      code: "N16",
      machineCode: "M01",
      pickupLocationCode: "L0",
      deliveryLocationCode: "L10",
    },
  ],
};
