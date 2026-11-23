import { Form, Input, InputNumber } from "antd";
import { useTranslation } from "react-i18next";

export function TextField({
  name,
  label,
  maxLength,
}: {
  name: string;
  label: string;
  maxLength: number;
}) {
  const { t } = useTranslation();
  return (
    <Form.Item
      name={name}
      label={label}
      rules={[
        { required: true, whitespace: true, message: t("requiredValue") },
      ]}
    >
      <Input maxLength={maxLength} />
    </Form.Item>
  );
}

export function NumberField({
  name,
  label,
  positiveInteger = false,
}: {
  name: string;
  label: string;
  positiveInteger?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Form.Item
      name={name}
      label={label}
      rules={
        positiveInteger
          ? [
              {
                required: true,
                type: "integer",
                min: 1,
                max: 2_147_483_647,
                message: t("positiveInteger"),
              },
            ]
          : [{ required: true, type: "number", message: t("numberRequired") }]
      }
    >
      <InputNumber
        style={{ width: "100%" }}
        min={positiveInteger ? 1 : undefined}
        max={positiveInteger ? 2_147_483_647 : undefined}
      />
    </Form.Item>
  );
}
