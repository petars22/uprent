import { ordersQuery } from "@/api/catalog";
import { googleAnalyticsQuery } from "@/api/optimizations";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Metric } from "@/components/metric";
import { RouteButton } from "@/components/route-button";
import { count, date } from "@/utils/format";
import { useQuery } from "@tanstack/react-query";
import type { GoogleAnalytics } from "@up-rent/shared";
import { Alert, Card, Progress, Select, Table, Tag } from "antd";
import { ClipboardList, DollarSign, Route } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { paths } from "./paths";

export default function AnalyticsRoute() {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState<string>();
  const usage = useQuery(googleAnalyticsQuery(month));
  const data = usage.data;
  const { data: orders } = useQuery(ordersQuery);
  const fleet = data?.rates.find(({ sku }) => sku === "fleet");
  const usd = new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: "USD",
    currencyDisplay: "code",
  });
  const price = (cents: number | null) =>
    cents === null ? "—" : usd.format(cents / 100);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("googleAnalyticsTitle")}</h1>
          <p className="mt-2 text-muted-foreground">
            {t("googleAnalyticsIntro")}
          </p>
        </div>
        <Select
          aria-label={t("billingMonth")}
          value={month ?? data?.month}
          onChange={setMonth}
          options={(data?.months ?? []).map((value) => ({
            value,
            label: value,
          }))}
          className="w-36"
        />
      </div>
      {usage.isPending && <Loading />}
      {usage.error && (
        <ErrorNotice error={usage.error} retry={() => void usage.refetch()} />
      )}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label={t("googleRequestCount")}
              value={count(data.requests.length)}
              icon={Route}
            />
            <Metric
              label={t("googleCompletedRequests")}
              value={count(
                data.requests.filter(({ outcome }) => outcome === "COMPLETED")
                  .length,
              )}
              icon={Route}
            />
            <Metric
              label={t("googleReservedShipments")}
              value={`${count(data.reservedShipments)} / ${count(data.appLimit)}`}
              icon={ClipboardList}
            />
            <Metric
              label={t("googleEstimatedCost")}
              value={price(data.estimatedCostCents)}
              icon={DollarSign}
            />
          </div>
          <Card title={t("googleAppLimit")}>
            <Progress
              percent={Math.min(
                100,
                Math.round((100 * data.reservedShipments) / data.appLimit),
              )}
            />
            <p className="text-muted-foreground">
              {t("googleAppLimitInfo", { limit: count(data.appLimit) })}
            </p>
          </Card>
          {data.untrackedShipments > 0 && (
            <Alert
              type="info"
              showIcon
              title={t("googleLegacyUsage", {
                units: count(data.untrackedShipments),
              })}
            />
          )}
          <Card title={t("googlePriceTitle")}>
            <Table
              size="small"
              rowKey="sku"
              pagination={false}
              dataSource={data.rates}
              scroll={{ x: "max-content" }}
              columns={[
                {
                  title: t("googleBillingType"),
                  dataIndex: "sku",
                  render: (sku) =>
                    t(sku === "single" ? "googleSingle" : "googleFleet"),
                },
                {
                  title: t("googleFreeShipments"),
                  dataIndex: "freeShipments",
                  render: count,
                },
                {
                  title: t("googleTrackedUnits"),
                  dataIndex: "trackedUnits",
                  render: count,
                },
                {
                  title: t("googlePricePerShipment"),
                  dataIndex: "centsPerShipment",
                  render: price,
                },
              ]}
            />
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <a
                href="https://developers.google.com/maps/billing-and-pricing/pricing#routes-prices-lists"
                target="_blank"
                rel="noreferrer"
              >
                {t("googleOfficialPrices")}
              </a>
              <a
                href="https://console.cloud.google.com/billing"
                target="_blank"
                rel="noreferrer"
              >
                {t("openCloudBilling")}
              </a>
            </div>
          </Card>
          <Card title={t("googleRequestHistory")}>
            <Table<GoogleAnalytics["requests"][number]>
              size="small"
              rowKey="id"
              dataSource={data.requests}
              scroll={{ x: "max-content" }}
              pagination={{
                pageSize: 10,
                hideOnSinglePage: true,
                showSizeChanger: false,
              }}
              locale={{ emptyText: t("googleNoTrackedRequests") }}
              columns={[
                {
                  title: t("calculationTime"),
                  dataIndex: "createdAt",
                  render: date,
                },
                {
                  title: t("googleLinkedPlan"),
                  key: "plan",
                  render: (_, request) =>
                    request.run ? (
                      <RouteButton
                        type="link"
                        size="small"
                        to={paths.run(request.run.id)}
                      >
                        {request.run.name ?? t("results")}
                      </RouteButton>
                    ) : (
                      "—"
                    ),
                },
                {
                  title: t("vehicles"),
                  dataIndex: "vehicleCount",
                  render: count,
                },
                {
                  title: t("orders"),
                  dataIndex: "shipmentCount",
                  render: count,
                },
                {
                  title: t("status"),
                  dataIndex: "outcome",
                  render: (value) => <Tag>{t("googleOutcome." + value)}</Tag>,
                },
                {
                  title: t("googleEstimatedCost"),
                  dataIndex: "estimatedCostCents",
                  render: price,
                },
                {
                  title: t("googleAfterFreeCost"),
                  dataIndex: "afterFreeCents",
                  render: price,
                },
              ]}
            />
            <p className="mt-3 text-sm text-muted-foreground">
              {t("googleEstimateScope")}
            </p>
          </Card>
          {orders && fleet && (
            <Card title={t("googleFleetProjectionTitle")}>
              <p>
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
              </p>
            </Card>
          )}
        </>
      )}
    </>
  );
}
