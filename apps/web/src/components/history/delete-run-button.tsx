import { deleteRun, historyQuery, runQuery } from "@/api/optimizations";
import { ErrorNotice } from "@/components/feedback";
import { date } from "@/utils/format";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RunSummary } from "@up-rent/shared";
import { Button, Modal } from "antd";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export function DeleteRunButton({ run }: { run: RunSummary }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const deletion = useMutation({
    mutationFn: deleteRun,
    async onSuccess(_, id) {
      await client.cancelQueries({ queryKey: historyQuery.queryKey });
      client.removeQueries({ queryKey: runQuery(id).queryKey });
      setOpen(false);
      client.setQueryData(historyQuery.queryKey, (runs) =>
        runs?.filter((entry) => entry.id !== id),
      );
      void client.invalidateQueries({ queryKey: historyQuery.queryKey });
    },
  });
  return (
    <>
      <Button
        size="small"
        danger
        icon={<Trash2 size={14} aria-hidden />}
        aria-label={t("deletePlanAt", { date: date(run.createdAt) })}
        onClick={() => {
          deletion.reset();
          setOpen(true);
        }}
      >
        {t("delete")}
      </Button>
      <Modal
        open={open}
        title={t("deleteOptimization")}
        okText={t("delete")}
        cancelText={t("cancel")}
        confirmLoading={deletion.isPending}
        okButtonProps={{ danger: true }}
        cancelButtonProps={{ autoFocus: true, disabled: deletion.isPending }}
        closable={!deletion.isPending}
        keyboard={!deletion.isPending}
        mask={{ closable: false }}
        onCancel={() => {
          if (!deletion.isPending) setOpen(false);
        }}
        onOk={() => {
          if (!deletion.isPending) deletion.mutate(run.id);
        }}
      >
        <p className="mb-3">
          {t("deletePlanPrompt", { date: date(run.createdAt) })}
        </p>
        {deletion.error && <ErrorNotice error={deletion.error} />}
      </Modal>
    </>
  );
}
