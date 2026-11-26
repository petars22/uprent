import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import {
  Button,
  Failure,
  Label,
  Loading,
  Panel,
  Screen,
  styles,
} from "@/components/ui";
import { optimizations } from "@/lib/api";
import { date, km } from "@/lib/format";
import { shareOptimization } from "@/lib/pdf";
import { errorMessage } from "@/lib/error-message";

export default function HistoryScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const history = useQuery(optimizations.historyQuery);
  const remove = useMutation({
    mutationFn: optimizations.deleteRun,
    onSuccess: async (_result, id) => {
      Alert.alert(t("mobile.planDeleted"));
      client.removeQueries({ queryKey: optimizations.runQuery(id).queryKey });
      await client.invalidateQueries({
        queryKey: optimizations.historyQuery.queryKey,
      });
    },
    onError: (error) =>
      Alert.alert(t("mobile.deleteFailed"), errorMessage(error, t)),
  });
  const share = useMutation({
    mutationFn: async (id: string) =>
      shareOptimization(await client.fetchQuery(optimizations.runQuery(id))),
    onError: () => Alert.alert(t("pdfExportFailed")),
  });
  return (
    <Screen>
      <Label size="title">{t("historyTitle")}</Label>
      <Label size="subtle">{t("historyIntro")}</Label>
      <Failure error={history.error} retry={() => void history.refetch()} />
      {history.isPending && <Loading />}
      {history.data?.length === 0 && <Label>{t("emptyHistory")}</Label>}
      {history.data?.map((run) => (
        <Panel key={run.id}>
          <Label size="section">{run.name ?? t("unnamedOptimization")}</Label>
          <Label size="subtle">
            {date(run.createdAt)} ·{" "}
            {t(run.status === "COMPLETE" ? "completePlan" : "partialPlan")}
          </Label>
          <Label>
            {km(run.totalDistanceKm)} · {run.completedOrderCount}/
            {run.inputOrderCount} {t("completedOrders")}
          </Label>
          <View style={styles.row}>
            <Button
              kind="primary"
              title={t("open")}
              onPress={() =>
                router.push({ pathname: "/result", params: { id: run.id } })
              }
            />
            <Button
              title={t("exportPdf")}
              disabled={share.isPending}
              onPress={() => share.mutate(run.id)}
            />
            <Button
              kind="danger"
              title={t("delete")}
              disabled={remove.isPending}
              onPress={() =>
                Alert.alert(
                  t("deleteOptimization"),
                  t("deletePlanPrompt", { date: date(run.createdAt) }),
                  [
                    { text: t("cancel"), style: "cancel" },
                    {
                      text: t("delete"),
                      style: "destructive",
                      onPress: () => remove.mutate(run.id),
                    },
                  ],
                )
              }
            />
          </View>
        </Panel>
      ))}
    </Screen>
  );
}
