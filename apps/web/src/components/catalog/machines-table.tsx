import { kg } from "@/utils/format";
import type { Machine } from "@up-rent/shared";
import { Space, Table } from "antd";
import { useTranslation } from "react-i18next";
import { CatalogEditor } from "./catalog-editor";
import { DeleteCatalogRecord } from "./delete-catalog-record";

export function MachinesTable({ machines }: { machines: Machine[] }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex justify-end pb-3">
        <CatalogEditor resource="machines" />
      </div>
      <Table
        aria-label={t("machines")}
        size="small"
        pagination={{
          pageSize: 10,
          hideOnSinglePage: true,
          showSizeChanger: false,
        }}
        scroll={{ x: "max-content" }}
        rowKey="code"
        dataSource={machines}
        locale={{ emptyText: t("noMachines") }}
        columns={[
          { title: t("machine"), dataIndex: "code" },
          {
            title: t("weight"),
            dataIndex: "weightKg",
            align: "right",
            render: kg,
          },
          {
            title: t("actions"),
            key: "actions",
            render: (_, machine) => (
              <Space size={4}>
                <CatalogEditor resource="machines" record={machine} />
                <DeleteCatalogRecord resource="machines" code={machine.code} />
              </Space>
            ),
          },
        ]}
      />
    </>
  );
}
