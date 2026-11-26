import { Loading } from "@/components/feedback";
import { kg } from "@/utils/format";
import type { Location, Machine, OrderDetails } from "@up-rent/shared";
import { Space, Table } from "antd";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { DeleteCatalogRecord } from "./delete-catalog-record";

const OrderEditor = lazy(() => import("./order-editor"));
export function OrdersTable({
  orders,
  machines,
  locations,
}: {
  orders: OrderDetails[];
  machines: Machine[];
  locations: Location[];
}) {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<Loading />}>
      <OrderEditor machines={machines} locations={locations} />
      <Table
        aria-label={t("transportOrders")}
        size="small"
        pagination={{
          pageSize: 10,
          hideOnSinglePage: true,
          showSizeChanger: false,
        }}
        scroll={{ x: "max-content" }}
        rowKey="code"
        dataSource={orders}
        locale={{ emptyText: t("noOrders") }}
        columns={[
          {
            title: t("order"),
            dataIndex: "code",
            render: (code: string) => (
              <strong className="text-emphasis">{code}</strong>
            ),
          },
          { title: t("machine"), dataIndex: "machineCode" },
          {
            title: t("weight"),
            key: "weight",
            align: "right",
            render: (_, order) => kg(order.machine.weightKg),
          },
          { title: t("pickup"), dataIndex: "pickupLocationCode" },
          {
            title: t("delivery"),
            dataIndex: "deliveryLocationCode",
          },
          {
            title: t("actions"),
            key: "actions",
            render: (_, order) => (
              <Space size={4}>
                <OrderEditor
                  machines={machines}
                  locations={locations}
                  order={order}
                />
                <DeleteCatalogRecord resource="orders" code={order.code} />
              </Space>
            ),
          },
        ]}
      />
    </Suspense>
  );
}
