import { currentLanguage } from "@/locales/i18n";
import { scheduleTimeZone } from "@/utils/format";
import { combinePlannedStart } from "@/utils/planned-start";
import { DatePicker, Form, Radio, TimePicker } from "antd";
import type { Dayjs } from "dayjs";
import "dayjs/locale/en-gb";
import "dayjs/locale/hr";
import { useTranslation } from "react-i18next";

export function PlannedStartField({
  customStart,
  onCustomStartChange,
  disabled,
}: {
  customStart: boolean;
  onCustomStartChange: (custom: boolean) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <legend className="pb-2 text-sm font-semibold text-foreground!">
        {t("plannedStart")}
      </legend>
      <Radio.Group
        aria-label={t("plannedStart")}
        disabled={disabled}
        value={customStart ? "custom" : "now"}
        onChange={(event) =>
          onCustomStartChange(event.target.value === "custom")
        }
        options={[
          { value: "now", label: t("startNow") },
          { value: "custom", label: t("startCustom") },
        ]}
      />
      {customStart && (
        <>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item
              name="plannedDate"
              label={t("startDate")}
              preserve={false}
              className="mb-2!"
              rules={[{ required: true, message: t("startDateRequired") }]}
            >
              <DatePicker
                className="w-full"
                disabled={disabled}
                format={
                  currentLanguage() === "hr" ? "DD.MM.YYYY." : "DD/MM/YYYY"
                }
              />
            </Form.Item>
            <Form.Item
              name="plannedTime"
              label={t("startTime")}
              preserve={false}
              className="mb-2!"
              dependencies={["plannedDate"]}
              rules={[
                { required: true, message: t("startTimeRequired") },
                ({ getFieldValue }) => ({
                  async validator(_, value?: Dayjs) {
                    const date: Dayjs | undefined =
                      getFieldValue("plannedDate");
                    if (date && value && !combinePlannedStart(date, value)) {
                      throw new Error(t("startTimeUnavailable"));
                    }
                  },
                }),
              ]}
            >
              <TimePicker
                className="w-full"
                disabled={disabled}
                format="HH:mm"
                needConfirm={false}
              />
            </Form.Item>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("startZone", { zone: scheduleTimeZone })}
          </p>
        </>
      )}
      <p className="text-sm text-muted-foreground">{t("startHelp")}</p>
    </fieldset>
  );
}
