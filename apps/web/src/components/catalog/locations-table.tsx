import { count, locationName } from "@/utils/format";
import type { Location } from "@up-rent/shared";
import { Space, Table, Tag } from "antd";
import { useTranslation } from "react-i18next";
import { CatalogEditor } from "./catalog-editor";
import { DeleteCatalogRecord } from "./delete-catalog-record";

export function LocationsTable({ locations }: { locations: Location[] }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex justify-end pb-3">
        <CatalogEditor resource="locations" />
      </div>
      <Table
        aria-label={t("locations")}
        size="small"
        pagination={{
          pageSize: 10,
          hideOnSinglePage: true,
          showSizeChanger: false,
        }}
        scroll={{ x: "max-content" }}
        rowKey="code"
        dataSource={locations}
        locale={{ emptyText: t("noLocations") }}
        columns={[
          { title: t("code"), dataIndex: "code" },
          {
            title: "GPS",
            key: "gps",
            render: (_, l) =>
              l.latitude != null ? `${l.latitude}, ${l.longitude}` : "—",
          },
          {
            title: t("name"),
            key: "name",
            render: (_, location) => (
              <Space>
                {locationName(location)}
                {location.isBase && <Tag>{t("base")}</Tag>}
              </Space>
            ),
          },
          {
            title: "X (km)",
            dataIndex: "xKm",
            align: "right",
            render: count,
          },
          {
            title: "Y (km)",
            dataIndex: "yKm",
            align: "right",
            render: count,
          },
          {
            title: t("actions"),
            key: "actions",
            render: (_, location) => (
              <Space size={4}>
                <CatalogEditor resource="locations" record={location} />
                <DeleteCatalogRecord
                  resource="locations"
                  code={location.code}
                />
              </Space>
            ),
          },
        ]}
      />
    </>
  );
}
