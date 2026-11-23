import { RouteButton } from "@/components/route-button";
import { useAuthentication } from "@/hooks/use-authentication";
import { paths } from "@/routes/paths";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { AuthLayout } from "./auth-layout";
import { CredentialsForm } from "./credentials-form";

export function LoginScreen() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const submission = useAuthentication("login");
  return (
    <AuthLayout title={t("signInHeading")}>
      <p className="mb-4 text-muted-foreground">{t("signInHint")}</p>
      <CredentialsForm
        onSubmit={submission.mutate}
        pending={submission.isPending}
        error={submission.error}
        submitLabel={t("signIn")}
        minPasswordLength={1}
        passwordMessage={t("passwordRequired")}
        passwordAutoComplete="current-password"
      />
      <p className="mt-5 text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <RouteButton type="link" to={paths.register} state={state}>
          {t("register")}
        </RouteButton>
      </p>
    </AuthLayout>
  );
}
