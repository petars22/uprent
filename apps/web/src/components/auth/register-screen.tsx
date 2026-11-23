import { RouteButton } from "@/components/route-button";
import { useAuthentication } from "@/hooks/use-authentication";
import { paths } from "@/routes/paths";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { AuthLayout } from "./auth-layout";
import { CredentialsForm } from "./credentials-form";

export function RegisterScreen() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const submission = useAuthentication("register");
  return (
    <AuthLayout title={t("createAccount")}>
      <p className="mb-4 text-muted-foreground">{t("createAccountHint")}</p>
      <CredentialsForm
        onSubmit={submission.mutate}
        pending={submission.isPending}
        error={submission.error}
        submitLabel={t("register")}
        minPasswordLength={12}
        passwordMessage={t("passwordLength")}
        passwordAutoComplete="new-password"
        usernameHint={t("usernameHint")}
      />
      <p className="mt-5 text-center text-sm text-muted-foreground">
        {t("hasAccount")}{" "}
        <RouteButton type="link" to={paths.signIn} state={state}>
          {t("signIn")}
        </RouteButton>
      </p>
    </AuthLayout>
  );
}
