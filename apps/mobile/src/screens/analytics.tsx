import {
  Button,
  Failure,
  Label,
  Loading,
  Panel,
  Screen,
  styles,
} from "@/components/ui";
import { catalog, optimizations } from "@/lib/api";
import { count, date } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

export default function AnalyticsScreen() {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState<string>();
  const [page, setPage] = useState(0);
  const usage = useQuery(optimizations.googleAnalyticsQuery(month));
  const data = usage.data;
  const { data: orders } = useQuery(catalog.ordersQuery);
  const fleet = data?.rates.find(({ sku }) => sku === "fleet");
  const index = data?.months.indexOf(data.month) ?? 0;
  const usd = new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: "USD",
    currencyDisplay: "code",
  });
  const price = (cents: number | null) =>
    cents === null ? "—" : usd.format(cents / 100);
  const lastPage = Math.max(
    0,
    Math.ceil((data?.requests.length ?? 0) / 10) - 1,
  );
  const visiblePage = Math.min(page, lastPage);
  function changeMonth(value: string) {
    setMonth(value);
    setPage(0);
  }
  return (
    <Screen>
      <Label size="title">{t("googleAnalyticsTitle")}</Label>
      <Label size="subtle">{t("googleAnalyticsIntro")}</Label>
      {usage.isPending && <Loading />}
      <Failure error={usage.error} retry={() => void usage.refetch()} />
      {data && (
        <>
          <Panel>
            <Label size="section">
              {t("billingMonth")} · {data.month}
            </Label>
            <View style={styles.row}>
              <Button
                title={t("googlePreviousMonth")}
                disabled={index >= data.months.length - 1}
                onPress={() => changeMonth(data.months[index + 1])}
              />
              <Button
                title={t("googleNextMonth")}
                disabled={index <= 0}
                onPress={() => changeMonth(data.months[index - 1])}
              />
            </View>
            <Label>
              {t("googleCompletedRequests")} ·{" "}
              {count(
                data.requests.filter(({ outcome }) => outcome === "COMPLETED")
                  .length,
              )}
            </Label>
            <Label>
              {t("googleRequestCount")} · {count(data.requests.length)}
            </Label>
            <Label>
              {t("googleReservedShipments")} · {count(data.reservedShipments)} /{" "}
              {count(data.appLimit)}
            </Label>
            <Label>
              {t("googleEstimatedCost")} · {price(data.estimatedCostCents)}
            </Label>
            <Label size="subtle">
              {t("googleAppLimitInfo", { limit: count(data.appLimit) })}
            </Label>
            {data.untrackedShipments > 0 && (
              <Label size="subtle">
                {t("googleLegacyUsage", {
                  units: count(data.untrackedShipments),
                })}
              </Label>
            )}
          </Panel>
          <Panel>
            <Label size="section">{t("googlePriceTitle")}</Label>
            {data.rates.map((rate) => (
              <View key={rate.sku} style={{ gap: 4 }}>
                <Label>
                  {t(rate.sku === "single" ? "googleSingle" : "googleFleet")}
                </Label>
                <Label size="subtle">
                  {t("googleFreeShipments")} · {count(rate.freeShipments)}
                </Label>
                <Label size="subtle">
                  {t("googlePricePerShipment")} · {price(rate.centsPerShipment)}
                </Label>
              </View>
            ))}
          </Panel>
          <Label size="section">{t("googleRequestHistory")}</Label>
          <Label size="subtle">{t("googleEstimateScope")}</Label>
          {!data.requests.length && (
            <Label>{t("googleNoTrackedRequests")}</Label>
          )}
          {data.requests
            .slice(visiblePage * 10, (visiblePage + 1) * 10)
            .map((entry) => (
              <Panel key={entry.id}>
                <Label>
                  {date(entry.createdAt)} ·{" "}
                  {t("googleOutcome." + entry.outcome)}
                </Label>
                <Label size="subtle">
                  {t("vehicles")} · {entry.vehicleCount} / {t("orders")} ·{" "}
                  {entry.shipmentCount}
                </Label>
                <Label>
                  {t("googleEstimatedCost")} · {price(entry.estimatedCostCents)}
                </Label>
                <Label>
                  {t("googleAfterFreeCost")} · {price(entry.afterFreeCents)}
                </Label>
                {entry.run && (
                  <Button
                    title={entry.run.name ?? t("open")}
                    onPress={() =>
                      router.push({
                        pathname: "/result",
                        params: { id: entry.run!.id },
                      })
                    }
                  />
                )}
              </Panel>
            ))}
          {lastPage > 0 && (
            <View style={styles.row}>
              <Button
                title={t("googlePreviousPage")}
                disabled={visiblePage === 0}
                onPress={() => setPage(visiblePage - 1)}
              />
              <Label>
                {visiblePage + 1}/{lastPage + 1}
              </Label>
              <Button
                title={t("googleNextPage")}
                disabled={visiblePage === lastPage}
                onPress={() => setPage(visiblePage + 1)}
              />
            </View>
          )}
          {orders && fleet && (
            <Panel>
              <Label size="section">{t("googleFleetProjectionTitle")}</Label>
              <Label>
                {t("googleFleetProjection", {
                  orders: count(orders.length),
                  units: count(orders.length * 22),
                  free: count(fleet.freeShipments),
                  rate: price(fleet.centsPerShipment),
                  total: price(
                    Math.max(0, orders.length * 22 - fleet.freeShipments) *
                      fleet.centsPerShipment,
                  ),
                })}
              </Label>
            </Panel>
          )}
        </>
      )}
    </Screen>
  );
}
