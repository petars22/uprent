import { count } from "@/utils/format";
import { DEFAULT_SETTINGS } from "@up-rent/shared";
import { Button, Collapse, Form, InputNumber, Modal, Tooltip } from "antd";
import { Info } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export function SearchSettings() {
  const { t } = useTranslation();
  const [searchHelpOpen, setSearchHelpOpen] = useState(false);
  return (
    <>
      <Collapse
        items={[
          {
            key: "settings",
            label: t("searchSettings"),
            extra: (
              <Tooltip title={t("searchHelpTitle")}>
                <Button
                  type="text"
                  size="small"
                  aria-label={t("searchHelpTitle")}
                  icon={<Info className="size-4 text-emphasis" aria-hidden />}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ")
                      event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSearchHelpOpen(true);
                  }}
                />
              </Tooltip>
            ),
            forceRender: true,
            children: (
              <Form.Item
                name="maxIterations"
                label={t("maxIterations")}
                extra={t("maxIterationsHint")}
                rules={[
                  {
                    required: true,
                    type: "integer",
                    min: 0,
                    max: 100,
                    message: t("iterationsValidation"),
                  },
                ]}
              >
                <InputNumber min={0} max={100} />
              </Form.Item>
            ),
          },
        ]}
      />
      <Modal
        open={searchHelpOpen}
        title={t("searchHelpTitle")}
        onCancel={() => setSearchHelpOpen(false)}
        footer={
          <Button type="primary" onClick={() => setSearchHelpOpen(false)}>
            {t("closeSearchHelp")}
          </Button>
        }
      >
        <div className="space-y-4">
          <div>
            <h3 className="mb-1 font-semibold">
              {t("searchAlgorithmHeading")}
            </h3>
            <p>{t("searchAlgorithmDetails")}</p>
            <p className="mt-2">{t("searchRankingDetails")}</p>
          </div>
          <div>
            <h3 className="mb-1 font-semibold">{t("maxIterations")}</h3>
            <p>
              {t("searchRoundsDetails", {
                rounds: count(DEFAULT_SETTINGS.maxIterations),
              })}
            </p>
            <p className="mt-2">
              {t("searchEarlyStop", {
                limit: count(DEFAULT_SETTINGS.maxEvaluations),
              })}
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
