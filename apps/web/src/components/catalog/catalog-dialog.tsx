import { type CatalogResource } from "@/api/catalog";
import { ErrorNotice } from "@/components/feedback";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Form, Modal } from "antd";
import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function CatalogDialog<T extends object>({
  resource,
  trigger,
  triggerLabel,
  title,
  description,
  confirm,
  action,
  children,
  initialValues,
  destructive = false,
  disabled = false,
}: {
  resource: CatalogResource;
  trigger: string;
  triggerLabel?: string;
  title: string;
  description: string;
  confirm: string;
  action: (values: T) => Promise<unknown>;
  children?: ReactNode;
  initialValues?: Partial<T>;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<T>();
  const client = useQueryClient();
  const { message } = App.useApp();
  const mutation = useMutation({
    mutationFn: action,
    async onSuccess() {
      await client.invalidateQueries({ queryKey: [resource] });
      if (resource === "machines" || resource === "locations")
        await client.invalidateQueries({ queryKey: ["orders"] });
      if (resource === "drivers")
        await client.invalidateQueries({ queryKey: ["vehicles"] });
      void message.success(destructive ? t("deleted") : t("saved"));
      setOpen(false);
    },
  });

  return (
    <>
      <Button
        type={triggerLabel ? "default" : "primary"}
        icon={triggerLabel ? undefined : <Plus size={14} aria-hidden />}
        size="small"
        danger={destructive}
        disabled={disabled}
        aria-label={triggerLabel}
        onClick={() => {
          mutation.reset();
          setOpen(true);
        }}
      >
        {trigger}
      </Button>
      <Modal
        open={open}
        title={title}
        destroyOnHidden
        okText={confirm}
        cancelText={t("cancel")}
        confirmLoading={mutation.isPending}
        okButtonProps={{ danger: destructive }}
        cancelButtonProps={{
          disabled: mutation.isPending,
          autoFocus: destructive,
        }}
        closable={!mutation.isPending}
        keyboard={!mutation.isPending}
        mask={{ closable: false }}
        onCancel={() => {
          if (!mutation.isPending) setOpen(false);
        }}
        onOk={() => form.submit()}
      >
        <p className="mb-4 text-muted-foreground">{description}</p>
        {mutation.error && (
          <div className="mb-4">
            <ErrorNotice error={mutation.error} />
          </div>
        )}
        <Form<T>
          form={form}
          layout="vertical"
          preserve={false}
          disabled={mutation.isPending}
          initialValues={initialValues}
          onFinish={(values) => {
            if (!mutation.isPending) mutation.mutate(values);
          }}
        >
          {children}
        </Form>
      </Modal>
    </>
  );
}
