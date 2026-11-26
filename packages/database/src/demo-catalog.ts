import type { Driver, PlanningInput, Vehicle } from "@up-rent/shared";
import { demoInput } from "@up-rent/shared/demo";
import { geographicDemoLocations } from "./geographic-demo.js";

const fleetDetails: Record<string, Partial<Vehicle>> = {
  A: {
    widthM: 2.4,
    lengthM: 7.1,
    loadedWeightKg: 7500,
    platformLengthM: 5.2,
    platformWidthM: 2.3,
    equipment: ["ramp", "winch"],
    availableFrom: "07:00",
    availableUntil: "16:00",
    costPerKm: 0.85,
    costPerHour: 30,
  },
  B: {
    widthM: 2.55,
    lengthM: 11.2,
    loadedWeightKg: 18000,
    platformLengthM: 8.4,
    platformWidthM: 2.5,
    equipment: ["ramp", "winch", "lowLoader"],
    availableFrom: "06:00",
    availableUntil: "16:00",
    costPerKm: 1.45,
    costPerHour: 42,
  },
  C: {
    widthM: 2.5,
    lengthM: 8.8,
    loadedWeightKg: 12000,
    platformLengthM: 6.5,
    platformWidthM: 2.4,
    equipment: ["ramp"],
    availableFrom: "08:00",
    availableUntil: "17:00",
    costPerKm: 1.1,
    costPerHour: 35,
  },
};

export const demoDrivers: Driver[] = [
  {
    code: "V01",
    name: "Ivan Horvat",
    shiftStart: "07:00",
    shiftEnd: "16:00",
    drivingDate: "2026-11-26",
    drivingMinutes: 120,
  },
  {
    code: "V02",
    name: "Ana Kovač",
    shiftStart: "06:00",
    shiftEnd: "16:00",
    drivingDate: "2026-11-26",
    drivingMinutes: 210,
  },
  {
    code: "V03",
    name: "Marko Marić",
    shiftStart: "08:00",
    shiftEnd: "17:00",
    drivingDate: "2026-11-26",
    drivingMinutes: 60,
  },
];

export const demoCatalog: PlanningInput = {
  ...demoInput,
  vehicles: [
    ...demoInput.vehicles,
    {
      code: "C",
      name: "Kamion C",
      heightM: 3.5,
      maxPayloadKg: 5000,
      maxMachineCount: 2,
    },
  ].map((vehicle) => ({
    ...vehicle,
    ...fleetDetails[vehicle.code],
    breakAfterDrivingMinutes: 270,
    breakMinutes: 45,
  })),
  machines: [...demoInput.machines, { code: "M11", weightKg: 20_000 }],
  locations: geographicDemoLocations([
    ...demoInput.locations,
    { code: "L10", name: "Lokacija 10", xKm: 2000, yKm: 1000, isBase: false },
  ]),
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
