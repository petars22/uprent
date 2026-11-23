import { Card, Statistic } from "antd";
import type { LucideIcon } from "lucide-react";

export function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
}) {
  return (
    <Card styles={{ body: { padding: 16 } }}>
      <Statistic
        title={
          <span className="flex items-center gap-2">
            <Icon aria-hidden className="size-4 shrink-0 text-emphasis" />
            {label}
          </span>
        }
        value={value}
      />
    </Card>
  );
}
