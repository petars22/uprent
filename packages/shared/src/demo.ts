import { DEFAULT_RULES, type PlanningInput } from "./index";

export const demoInput: PlanningInput = {
  rules: DEFAULT_RULES,
  vehicles: [
    {
      code: "A",
      name: "Kamion A",
      heightM: 3.2,
      maxPayloadKg: 3500,
      maxMachineCount: 2,
    },
    {
      code: "B",
      name: "Kamion B",
      heightM: 3.85,
      maxPayloadKg: 10000,
      maxMachineCount: 3,
    },
  ],
  machines: [800, 1300, 1800, 2400, 3100, 3900, 4800, 6100, 7500, 9400].map(
    (weightKg, index) => ({
      code: `M${String(index + 1).padStart(2, "0")}`,
      weightKg,
    }),
  ),
  locations: [
    [0, 0],
    [3, 8],
    [10, 11],
    [17, 9],
    [9, -6],
    [26, 3],
    [-7, 13],
    [20, -8],
    [23, 15],
    [-8, -5],
  ].map(([xKm, yKm], index) => ({
    code: `L${index}`,
    name: index === 0 ? "Baza" : `Lokacija L${index}`,
    xKm,
    yKm,
    isBase: index === 0,
  })),
  orders: [
    [1, 3],
    [2, 5],
    [9, 4],
    [3, 0],
    [0, 8],
    [5, 7],
    [8, 2],
    [4, 9],
    [6, 1],
    [7, 3],
  ].map(([pickup, delivery], index) => {
    const suffix = String(index + 1).padStart(2, "0");
    return {
      code: `N${suffix}`,
      machineCode: `M${suffix}`,
      pickupLocationCode: `L${pickup}`,
      deliveryLocationCode: `L${delivery}`,
    };
  }),
};
