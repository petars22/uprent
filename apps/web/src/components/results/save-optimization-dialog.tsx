import { MAX_OPTIMIZATION_NAME_LENGTH } from "@up-rent/shared";
import { Form, Input, Modal } from "antd";
import { useTranslation } from "react-i18next";

export function SaveOptimizationDialog({
  open,
  pending,
  onClose,
  onSave,
}: {
  open: boolean;
  pending: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [nameForm] = Form.useForm<{ name: string }>();
  return (
    <Modal
      open={open}
      title={t("saveOptimization")}
      okText={t("save")}
      cancelText={t("cancel")}
      confirmLoading={pending}
      cancelButtonProps={{ disabled: pending }}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
      destroyOnHidden
      onCancel={() => {
        if (!pending) onClose();
      }}
      onOk={() => nameForm.submit()}
    >
      <Form
        form={nameForm}
        layout="vertical"
        preserve={false}
        disabled={pending}
        onFinish={({ name }) => {
          if (!pending) onSave(name.trim());
        }}
      >
        <Form.Item
          name="name"
          label={t("optimizationName")}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t("optimizationNameRequired"),
            },
            {
              max: MAX_OPTIMIZATION_NAME_LENGTH,
              message: t("optimizationNameTooLong", {
                limit: MAX_OPTIMIZATION_NAME_LENGTH,
              }),
            },
          ]}
        >
          <Input maxLength={MAX_OPTIMIZATION_NAME_LENGTH} autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  );
}
