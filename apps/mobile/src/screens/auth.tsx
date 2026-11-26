import logo from "../../assets/logo.png";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { loginSchema, registrationSchema } from "@up-rent/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, View } from "react-native";
import {
  Button,
  Failure,
  Field,
  Label,
  Panel,
  Screen,
  Settings,
} from "@/components/ui";
import { authenticate, sessionQuery } from "@/lib/api";
import { clearPrivateCache } from "@/lib/query";

export default function AuthScreen() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [issue, setIssue] = useState("");
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (credentials: { username: string; password: string }) =>
      authenticate(mode, credentials),
    onSuccess(user) {
      clearPrivateCache();
      client.setQueryData(sessionQuery.queryKey, user);
    },
  });
  const registering = mode === "register";

  function submit() {
    const parsed = (registering ? registrationSchema : loginSchema).safeParse({
      username,
      password,
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setIssue(
        t(
          field === "username"
            ? "usernameValidation"
            : registering
              ? "passwordLength"
              : "passwordRequired",
        ),
      );
      return;
    }
    setIssue("");
    mutation.mutate(parsed.data);
  }

  return (
    <Screen>
      <View
        style={{
          alignSelf: "flex-start",
          backgroundColor: "#272723",
          padding: 15,
          borderRadius: 10,
        }}
      >
        <Image
          source={logo}
          accessibilityLabel="UP RENT"
          style={{ width: 166, height: 50 }}
          resizeMode="contain"
        />
      </View>
      <Settings />
      <Panel>
        <Label size="title">
          {t(registering ? "createAccount" : "signInHeading")}
        </Label>
        <Label size="subtle">
          {t(registering ? "createAccountHint" : "signInHint")}
        </Label>
        <Field
          label={t("username")}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
        />
        <Field
          label={t("password")}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={registering ? "new-password" : "current-password"}
          onSubmitEditing={submit}
        />
        {issue && <Label>{issue}</Label>}
        <Failure error={mutation.error} />
        <Button
          kind="primary"
          title={t(
            mutation.isPending
              ? "loading"
              : registering
                ? "register"
                : "signIn",
          )}
          disabled={mutation.isPending}
          onPress={submit}
        />
      </Panel>
      <Button
        title={t(registering ? "signIn" : "register")}
        disabled={mutation.isPending}
        onPress={() => {
          mutation.reset();
          setIssue("");
          setMode(registering ? "login" : "register");
        }}
      />
    </Screen>
  );
}
