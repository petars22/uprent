import { count } from "@/utils/format";
import { Checkbox, Listy } from "antd";
import { useTranslation } from "react-i18next";

export function SelectionList({
  label,
  items,
  selected,
  empty,
  disabled,
  onChange,
}: {
  label: string;
  items: { code: string; description: string }[];
  selected: string[];
  empty: string;
  disabled: boolean;
  onChange: (next: string[] | null) => void;
}) {
  const { t } = useTranslation();
  const allSelected = items.length > 0 && selected.length === items.length;
  const checked = new Set(selected);
  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <legend className="pb-2 text-sm font-semibold text-foreground!">
        {label}
      </legend>
      {items.length ? (
        <div className="rounded-lg border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-inset px-3 py-2">
            <Checkbox
              checked={allSelected}
              indeterminate={selected.length > 0 && !allSelected}
              onChange={() => onChange(allSelected ? [] : null)}
            >
              {t("selectAll")}
            </Checkbox>
            <span className="text-sm text-muted-foreground" role="status">
              {t("selectedCount", {
                selected: count(selected.length),
                total: count(items.length),
              })}
            </span>
          </div>
          <Listy
            items={items}
            rowKey="code"
            style={{ maxHeight: 240, overflowY: "auto" }}
            styles={{ item: { padding: "8px 12px" } }}
            itemRender={({ code, description }) => (
              <Checkbox
                style={{ width: "100%" }}
                checked={checked.has(code)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...selected, code]
                      : selected.filter((id) => id !== code),
                  )
                }
              >
                <strong className="mr-2">{code}</strong>
                <span className="text-muted-foreground">{description}</span>
              </Checkbox>
            )}
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
    </fieldset>
  );
}
