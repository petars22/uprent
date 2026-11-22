import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export function Metric({
  label,
  value,
  icon: Icon,
  description,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  description?: string;
}) {
  return (
    <Card className="relative gap-2 rounded-xl p-4 shadow-none sm:p-5">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Icon aria-hidden className="size-4 shrink-0 text-primary" />
        <span>{label}</span>
      </div>
      <strong className="text-2xl leading-tight tracking-tight tabular-nums sm:text-3xl">
        {value}
      </strong>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </Card>
  );
}
