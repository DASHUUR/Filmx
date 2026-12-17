import { useState } from "react";
import { router } from "expo-router";
import {
  sendEmailVerification,
  createUserWithEmailAndPassword,
  updateProfile,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import { auth } from "../config/firebase";
import { Page, T, B, Brand, Field, back, useUI, toast, confirm } from "../ui";
export function Account({
  mode,
}: {
  mode: "Login" | "Register" | "ForgotPassword";
}) {
  const { t, c } = useUI(),
    [email, E] = useState(""),
    [password, P] = useState(""),
    [name, N] = useState(""),
    [show, V] = useState(false),
    [busy, Bs] = useState(false),
    [err, X] = useState("");
  const register = mode === "Register",
    reset = mode === "ForgotPassword";
  const title = reset
    ? t("Reset password")
    : register
      ? t("Create account")
      : t("Sign in");
  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim()))
      return X(t("Check your email address"));
    if (register && (!name.trim() || password.length < 6))
      return X(t("Enter your name and at least 6 password characters"));
    Bs(true);
    X("");
    try {
      if (reset) {
        await sendPasswordResetEmail(auth, email.trim());
        toast(t("Check your inbox"));
        back();
        return;
      }
      if (register) {
        const { user } = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        try {
          await updateProfile(user, { displayName: name.trim() });
          await sendEmailVerification(user);
        } catch {
          await signOut(auth);
          toast(t("Account created. Retry verification in Profile."));
          router.replace("/Login");
          return;
        }
        await signOut(auth);
        toast(t("Check your verification email"));
        router.replace("/Login");
        return;
      }
      await signInWithEmailAndPassword(auth, email.trim(), password);
      back();
    } catch (e) {
      const code = (e as { code: string }).code;
      X(
        code === "auth/email-already-in-use"
          ? t("Email already in use")
          : code === "auth/network-request-failed"
            ? t("Check your connection")
            : code === "auth/too-many-requests"
              ? t("Try again later")
              : t("Check your email and password"),
      );
    } finally {
      Bs(false);
    }
  }
  const strength =
    Number(password.length >= 8) +
    Number(/\d/.test(password)) +
    Number(/[^\w]/.test(password));
  return (
    <Page title={title}>
      <Brand />
      {__DEV__ && auth.emulatorConfig && <T soft>{t("Local test account")}</T>}
      <T size={30}>{title}</T>
      {register && (
        <>
          <T heavy>{t("Display name")}</T>
          <Field
            value={name}
            onChangeText={N}
            maxLength={60}
            placeholder={t("Your name")}
          />
        </>
      )}
      <T heavy>{t("Email")}</T>
      <Field
        value={email}
        onChangeText={E}
        keyboardType="email-address"
        autoComplete="email"
        placeholder="name@example.com"
      />
      {!reset && (
        <>
          <T heavy>{t("Password")}</T>
          <Field
            placeholder={t("Password")}
            secureTextEntry={!show}
            value={password}
            onChangeText={P}
            autoComplete={register ? "new-password" : "current-password"}
          />
          <B
            icon={show ? "eye-off" : "eye"}
            label={show ? t("Hide") : t("Show")}
            on={() => V(!show)}
          />
          {register && (
            <T soft>
              {t("Strength")} · {strength}/3
            </T>
          )}
        </>
      )}
      {!!err && <T color={c.error}>{err}</T>}
      <B active disabled={busy} label={busy ? "…" : title} on={submit} />
      {mode === "Login" && (
        <>
          <B
            label={t("Forgot password?")}
            on={() => router.push("/ForgotPassword")}
          />
          <B
            label={t("Create account")}
            on={() => router.replace("/Register")}
          />
        </>
      )}
      {register && (
        <B label={t("Sign in")} on={() => router.replace("/Login")} />
      )}
    </Page>
  );
}
export function Logout() {
  const { t } = useUI();
  return (
    <B
      label={t("Sign out")}
      icon="exit-outline"
      on={() =>
        confirm(t("Sign out?"), async () => {
          await signOut(auth);
          if (router.canDismiss()) router.dismissAll();
          router.replace("/");
        })
      }
    />
  );
}
