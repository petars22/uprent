import {
  deleteVehiclePhoto,
  saveVehiclePhoto,
  vehiclePhotoUrl,
  vehiclesQuery,
} from "@/api/catalog";
import { errorMessage } from "@/api/errors";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MAX_VEHICLE_PHOTO_BYTES, type Vehicle } from "@up-rent/shared";
import credits from "@up-rent/shared/vehicle-photos/credits.json";
import truckA from "@up-rent/shared/vehicle-photos/truck-a.jpg";
import truckB from "@up-rent/shared/vehicle-photos/truck-b.jpg";
import truckC from "@up-rent/shared/vehicle-photos/truck-c.jpg";
import { App, Button, Popconfirm, Space, Upload } from "antd";
import { ImagePlus, Truck } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

const samples = new Map([
  ["A", { ...credits.A, url: truckA }],
  ["B", { ...credits.B, url: truckB }],
  ["C", { ...credits.C, url: truckC }],
]);
const imageTypes = ["image/jpeg", "image/png", "image/webp"];

function useVehiclePhoto(vehicle: Vehicle) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const local =
    import.meta.env.DEV &&
    ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const uploaded = local && vehicle.photoUpdatedAt;
  const uploadedUrl = uploaded
    ? vehiclePhotoUrl(vehicle.code) + "?v=" + encodeURIComponent(uploaded)
    : undefined;
  const customUrl = uploadedUrl === failedUrl ? undefined : uploadedUrl;
  const sample = customUrl ? undefined : samples.get(vehicle.code);
  return {
    local,
    uploaded,
    sample,
    src: customUrl ?? sample?.url,
    onError: customUrl ? () => setFailedUrl(customUrl) : undefined,
  };
}

export function VehicleThumbnail({ vehicle }: { vehicle: Vehicle }) {
  const { t } = useTranslation();
  const { src, sample, onError } = useVehiclePhoto(vehicle);
  if (!src) return null;
  const alt = sample
    ? t("vehicleExamplePhoto", { name: vehicle.name })
    : vehicle.name;
  const image = (
    <img
      src={src}
      alt={alt}
      onError={onError}
      className="h-9 w-14 shrink-0 rounded-md object-cover lg:my-2 lg:h-16 lg:w-28"
      loading="lazy"
    />
  );
  return sample ? (
    <a
      href={sample.source}
      target="_blank"
      rel="noreferrer"
      className="shrink-0"
      aria-label={`${alt} · ${sample.author} · ${sample.license}`}
    >
      {image}
    </a>
  ) : (
    image
  );
}

export function VehiclePhoto({ vehicle }: { vehicle: Vehicle }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const client = useQueryClient();
  const { local, uploaded, sample, src, onError } = useVehiclePhoto(vehicle);
  const mutation = useMutation({
    mutationFn: (file: File | null) =>
      file
        ? saveVehiclePhoto(vehicle.code, file)
        : deleteVehiclePhoto(vehicle.code),
    async onSuccess(_data, file) {
      await client.invalidateQueries({ queryKey: vehiclesQuery.queryKey });
      void message.success(
        t(file ? "vehiclePhotoSaved" : "vehiclePhotoRemoved"),
      );
    },
    onError(error) {
      void message.error(errorMessage(error));
    },
  });

  return (
    <div className="space-y-2">
      <div className="flex aspect-[2.4] items-center justify-center overflow-hidden rounded-md border border-border bg-background">
        {src ? (
          <img
            src={src}
            onError={onError}
            alt={
              sample
                ? t("vehicleExamplePhoto", { name: vehicle.name })
                : vehicle.name
            }
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <Truck className="size-10 text-muted-foreground" aria-hidden />
        )}
      </div>
      {sample && (
        <a
          className="block text-xs text-muted-foreground hover:underline"
          href={sample.source}
          target="_blank"
          rel="noreferrer"
        >
          {t("examplePhoto")} · {sample.author} · {sample.license}
        </a>
      )}
      {local && (
        <Space wrap size={6}>
          <Upload
            accept={imageTypes.join(",")}
            showUploadList={false}
            disabled={mutation.isPending}
            beforeUpload={(file) => {
              if (!imageTypes.includes(file.type) || !file.size)
                void message.error(t("api.INVALID_VEHICLE_PHOTO"));
              else if (file.size > MAX_VEHICLE_PHOTO_BYTES)
                void message.error(t("vehiclePhotoTooLarge"));
              else mutation.mutate(file);
              return Upload.LIST_IGNORE;
            }}
          >
            <Button
              size="small"
              loading={mutation.isPending}
              icon={<ImagePlus size={14} aria-hidden />}
            >
              {t(uploaded ? "replaceVehiclePhoto" : "addVehiclePhoto")}
            </Button>
          </Upload>
          {uploaded && (
            <Popconfirm
              title={t("removeVehiclePhoto")}
              onConfirm={() => mutation.mutate(null)}
              okText={t("delete")}
              cancelText={t("cancel")}
            >
              <Button size="small" disabled={mutation.isPending}>
                {t("removeVehiclePhoto")}
              </Button>
            </Popconfirm>
          )}
        </Space>
      )}
    </div>
  );
}
