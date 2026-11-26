import type {
  PlannedRoute,
  RouteStop,
  SavedRun,
  Vehicle,
} from "@up-rent/shared";
import { stopActionTimes } from "@up-rent/shared/stop-action-times";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  count,
  duration,
  kg,
  km,
  locationName,
  scheduleTime,
  vehicleName,
} from "@/lib/format";
import { Button, Label, Panel } from "./ui";
import { GoogleDirections } from "./google-directions";
import { VehiclePhoto } from "./vehicle-photo";

function StopActions({ stop, run }: { stop: RouteStop; run: SavedRun }) {
  const { t } = useTranslation();
  return stopActionTimes(stop, run.input.rules).map(
    ({ action, completionMinutes }) => {
      const order = run.input.orders.find(
        (candidate) => candidate.code === action.orderCode,
      );
      return (
        <View key={action.sequence} style={{ gap: 2, marginVertical: 4 }}>
          <Label>
            {t(action.actionType === "PICKUP" ? "pickup" : "delivery")} ·{" "}
            {action.orderCode} · {order?.machineCode}
          </Label>
          <Label size="subtle">
            {t("loadAfterAction")} · {kg(action.loadKgAfter)} ·{" "}
            {t("machinesWithCount", { countLabel: action.machineCountAfter })}
          </Label>
          <Label size="subtle">
            {t(
              run.plannedStartAt
                ? "actionCompletion"
                : "actionCompletionElapsed",
              { time: scheduleTime(run.plannedStartAt, completionMinutes) },
            )}
          </Label>
        </View>
      );
    },
  );
}

function StopTiming({ stop, run }: { stop: RouteStop; run: SavedRun }) {
  const { t } = useTranslation();
  return (
    <Label size="subtle">
      {t("arrivalDeparture")} ·{" "}
      {scheduleTime(run.plannedStartAt, stop.arrivalMinutes)} /{" "}
      {scheduleTime(run.plannedStartAt, stop.departureMinutes)} ·{" "}
      {t("dwellTime")} {duration(stop.departureMinutes - stop.arrivalMinutes)}
    </Label>
  );
}

export function LocationVisits({
  code,
  run,
  geographic,
}: {
  code: string;
  run: SavedRun;
  geographic: boolean;
}) {
  const { t } = useTranslation();
  const location = run.input.locations.find(
    (candidate) => candidate.code === code,
  );
  if (!location) return null;
  const visits = run.routes.flatMap((route) => {
    const stops = route.stops.filter((stop) => stop.locationCode === code);
    return stops.length ? [{ route, stops }] : [];
  });
  return (
    <Panel>
      <Label size="section">
        {location.code} · {locationName(location)}
      </Label>
      {geographic && (
        <Label size="subtle">
          GPS {location.latitude}, {location.longitude}
        </Label>
      )}
      {!visits.length && <Label size="subtle">{t("noStops")}</Label>}
      {visits.map(({ route, stops }) => {
        const vehicle = run.input.vehicles.find(
          (candidate) => candidate.code === route.vehicleCode,
        );
        return (
          <View key={route.vehicleCode} style={{ gap: 5 }}>
            <Label size="section">
              {t("visitTitle", {
                vehicle: vehicle ? vehicleName(vehicle) : route.vehicleCode,
                code,
              })}
            </Label>
            {stops.map((stop) => (
              <View key={stop.sequence}>
                {route.stops.length === 1 ? (
                  <Label>{t("idleAtBase")}</Label>
                ) : (
                  <>
                    <Label>
                      {t(
                        stop.sequence === 1
                          ? "visitDepartureDetails"
                          : stop.sequence === route.stops.length
                            ? "visitReturnDetails"
                            : "visitDetails",
                        {
                          stop: count(stop.sequence),
                          time: scheduleTime(
                            run.plannedStartAt,
                            stop.sequence === 1
                              ? stop.departureMinutes
                              : stop.arrivalMinutes,
                          ),
                        },
                      )}
                    </Label>
                    {stop.sequence > 1 &&
                      stop.sequence < route.stops.length && (
                        <Label size="subtle">
                          {t("visitDepartureTime", {
                            time: scheduleTime(
                              run.plannedStartAt,
                              stop.departureMinutes,
                            ),
                          })}
                        </Label>
                      )}
                    <Label size="subtle">
                      {t("visitDwellTime", {
                        time: duration(
                          stop.departureMinutes - stop.arrivalMinutes,
                        ),
                      })}
                    </Label>
                  </>
                )}
                <StopActions stop={stop} run={run} />
              </View>
            ))}
          </View>
        );
      })}
    </Panel>
  );
}

export function VehicleRoute({
  route,
  photoVehicle,
  run,
  color,
  onSelect,
}: {
  route: PlannedRoute;
  photoVehicle?: Vehicle;
  run: SavedRun;
  color: string;
  onSelect: (code: string) => void;
}) {
  const { t } = useTranslation();
  const vehicle = run.input.vehicles.find(
    (candidate) => candidate.code === route.vehicleCode,
  );
  const imageVehicle = photoVehicle ?? vehicle;
  const drivers = run.diagnostics.driverAvailability?.find(
    ({ vehicleCode }) => vehicleCode === route.vehicleCode,
  );
  return (
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 16,
            height: 5,
            borderRadius: 3,
            backgroundColor: color,
          }}
        />
        {imageVehicle && <VehiclePhoto vehicle={imageVehicle} thumbnail />}
        <Label size="section">
          {vehicle ? vehicleName(vehicle) : route.vehicleCode}
        </Label>
      </View>
      {vehicle?.heightM != null && (
        <Label size="subtle">
          {t("vehicleHeight", { value: count(vehicle.heightM) })}
        </Label>
      )}
      {drivers?.selected && (
        <Label>
          {t("selectedRouteDriver", { name: drivers.selected.name })}
        </Label>
      )}
      {!!drivers?.alternatives.length && (
        <Label>
          {t(
            drivers.selected
              ? "routeDriverAlternatives"
              : "availableRouteDrivers",
            {
              names: drivers.alternatives.map(({ name }) => name).join(", "),
            },
          )}
        </Label>
      )}
      {drivers && !drivers.selected && !drivers.alternatives.length && (
        <Label>
          {t(
            drivers.driversOnOtherRoutes
              ? "driversOnOtherRoutes"
              : drivers.assignedCount
                ? "noAvailableRouteDriver"
                : "noAssignedDriver",
          )}
        </Label>
      )}
      {vehicle && (
        <Label size="subtle">
          {t("vehicleCapacity", {
            payload: kg(vehicle.maxPayloadKg),
            machines: vehicle.maxMachineCount,
          })}
        </Label>
      )}
      <Label>
        {km(route.totalDistanceKm)} · {route.completedOrderCount}{" "}
        {t("completedOrders")}
      </Label>
      <Label size="subtle">
        {t("driving")} {duration(route.drivingMinutes)} · {t("handling")}{" "}
        {duration(route.serviceMinutes)} · {t("workingTime")}{" "}
        {duration(route.elapsedMinutes)}
      </Label>
      <GoogleDirections stops={route.stops} locations={run.input.locations} />
      {route.stops.map((stop) => {
        const location = run.input.locations.find(
          (candidate) => candidate.code === stop.locationCode,
        );
        const title =
          stop.sequence +
          ". " +
          stop.locationCode +
          (location ? " · " + locationName(location) : "");
        const atBase =
          location?.isBase &&
          (stop.sequence === 1 || stop.sequence === route.stops.length);
        return (
          <View key={stop.sequence} style={{ gap: 4, marginTop: 8 }}>
            <Button title={title} onPress={() => onSelect(stop.locationCode)} />
            {atBase && (
              <Label>
                {t(
                  route.stops.length === 1
                    ? "idleAtBase"
                    : stop.sequence === 1
                      ? "departure"
                      : "return",
                )}
              </Label>
            )}
            <Label size="subtle">
              {t("leg")} {km(stop.distanceFromPreviousKm)} ·{" "}
              {t("fromDeparture")} {km(stop.cumulativeDistanceKm)}
            </Label>
            <StopTiming stop={stop} run={run} />
            <StopActions stop={stop} run={run} />
          </View>
        );
      })}
    </Panel>
  );
}
