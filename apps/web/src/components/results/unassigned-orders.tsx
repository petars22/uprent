import { count } from "@/utils/format";
import { unassignedOrderReason } from "@/utils/unassigned-order-reason";
import type { SavedRun } from "@up-rent/shared";
import { Alert } from "antd";
import { useTranslation } from "react-i18next";

export function UnassignedOrders({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  if (!run.unassignedOrders.length) return null;

  return (
    <div className="mb-5">
      <Alert
        type="warning"
        showIcon
        title={t("unassignedCount", {
          countLabel: count(run.unassignedOrders.length),
        })}
        description={
          <ul className="list-disc space-y-1 pl-4">
            {run.unassignedOrders.map((order) => (
              <li key={order.orderCode}>
                <strong>{order.orderCode}</strong> ·{" "}
                {unassignedOrderReason(order, run.input, t)}
              </li>
            ))}
          </ul>
        }
      />
    </div>
  );
}
