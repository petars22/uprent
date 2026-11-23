import { ErrorNotice } from "@/components/feedback";
import type { Credentials } from "@up-rent/shared";
import { Button, Form, Input } from "antd";
import { useTranslation } from "react-i18next";

export function CredentialsForm({
  onSubmit,
  pending,
  error,
  submitLabel,
  minPasswordLength,
  passwordMessage,
  passwordAutoComplete,
  usernameHint,
}: {
  onSubmit: (credentials: Credentials) => void;
  pending: boolean;
  error: Error | null;
  submitLabel: string;
  minPasswordLength: number;
  passwordMessage: string;
  passwordAutoComplete: "current-password" | "new-password";
  usernameHint?: string;
}) {
  const { t } = useTranslation();
  return (
    <>
      {error && (
        <div className="mb-4">
          <ErrorNotice error={error} />
        </div>
      )}
      <Form<Credentials>
        layout="vertical"
        disabled={pending}
        onFinish={onSubmit}
      >
        <Form.Item
          label={t("username")}
          name="username"
          rules={[
            {
              required: true,
              pattern: /^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/,
              message: t("usernameValidation"),
            },
          ]}
          extra={usernameHint}
        >
          <Input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={32}
          />
        </Form.Item>
        <Form.Item
          label={t("password")}
          name="password"
          rules={[
            {
              required: true,
              min: minPasswordLength,
              max: 128,
              message: passwordMessage,
            },
          ]}
        >
          <Input.Password maxLength={128} autoComplete={passwordAutoComplete} />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          size="large"
          block
          loading={pending}
        >
          {submitLabel}
        </Button>
      </Form>
    </>
  );
}
