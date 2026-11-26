import { locationWriteSchema, type Location } from "@up-rent/shared";

// Published WGS84 coordinates of Petrol stations used as demonstration stops.
const sites = [
  ["L0", "Lučko, Karlovačka cesta 221", 45.760517, 15.899704],
  ["L1", "Dubrava 62, Zagreb", 45.8262, 16.045074],
  ["L2", "Zaprešić, Avenija hrvatskih branitelja 4", 45.841747, 15.817581],
  ["L3", "Kobiljak, Kobiljačka cesta 11", 45.824753, 16.150534],
  ["L4", "Zagreb, Remetinečka cesta 151", 45.76893, 15.949796],
  ["L5", "Samobor, Ulica grada Wirgesa 24", 45.811623, 15.713535],
  ["L6", "Zagreb, Zagrebačka cesta 169", 45.803516, 15.919033],
  ["L7", "Zagreb, Zagrebačka avenija 9", 45.795853, 15.909511],
  ["L8", "Sesvete, Slavonska avenija 61", 45.805798, 16.109362],
  ["L9", "Zagreb, Avenija Većeslava Holjevca 42A", 45.76125, 15.981533],
  ["L10", "Sesvete, Slavonska avenija 51", 45.806694, 16.097076],
  ["ZG01", "Zagreb, Nadinska ulica 25", 45.734295, 16.013784],
  ["ZG02", "Zagreb, Jadranska avenija 11", 45.76799, 15.928432],
  ["ZG03", "Zagreb, Samoborska cesta 145A", 45.81202, 15.862168],
  ["ZG04", "Sesvete, Ulica Ljudevita Posavskog 4", 45.823532, 16.100237],
] as const;

export function geographicDemoLocations(existing: Location[]): Location[] {
  const byCode = new Map(existing.map((location) => [location.code, location]));
  return sites.map(([code, address, latitude, longitude]) =>
    locationWriteSchema.parse({
      isBase: false,
      ...byCode.get(code),
      code,
      name: "Petrol · " + address,
      latitude,
      longitude,
    }),
  );
}
