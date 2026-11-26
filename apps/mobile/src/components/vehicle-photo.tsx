import type { Vehicle } from "@up-rent/shared";
import credits from "@up-rent/shared/vehicle-photos/credits.json";
import truckA from "@up-rent/shared/vehicle-photos/truck-a.jpg";
import truckB from "@up-rent/shared/vehicle-photos/truck-b.jpg";
import truckC from "@up-rent/shared/vehicle-photos/truck-c.jpg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Linking, Pressable, StyleSheet } from "react-native";
import { localVehiclePhotoSource } from "@/lib/api";

const examples = new Map([
  [
    "A",
    {
      ...credits.A,
      sourceImage: truckA,
    },
  ],
  [
    "B",
    {
      ...credits.B,
      sourceImage: truckB,
    },
  ],
  [
    "C",
    {
      ...credits.C,
      sourceImage: truckC,
    },
  ],
]);

export function VehiclePhoto({
  vehicle,
  thumbnail = false,
}: {
  vehicle: Vehicle;
  thumbnail?: boolean;
}) {
  const { t } = useTranslation();
  const [failedUri, setFailedUri] = useState<string>();
  const uploaded = localVehiclePhotoSource(
    vehicle.code,
    vehicle.photoUpdatedAt,
  );
  const custom = uploaded?.uri !== failedUri ? uploaded : undefined;
  const example = custom ? undefined : examples.get(vehicle.code);
  const source = custom ?? example?.sourceImage;
  if (!source) return null;

  const label = example
    ? t("vehicleExamplePhoto", { name: vehicle.name })
    : vehicle.name;
  const image = (
    <Image
      source={source}
      style={thumbnail ? styles.thumbnail : styles.photo}
      resizeMode="cover"
      accessibilityLabel={label}
      onError={custom ? () => setFailedUri(custom.uri) : undefined}
    />
  );
  if (!example) return image;
  const credit = [example.author, example.license].join(" · ");
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label + " · " + credit}
      onPress={() =>
        void Linking.openURL(example.source).catch(() => undefined)
      }
    >
      {image}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", height: 132, borderRadius: 8 },
  thumbnail: { width: 56, height: 38, borderRadius: 6 },
});
