import { useState, useCallback } from "react";
import { useFocusEffect, router } from "expo-router";
import { Avatar } from "./EditProfileScreen";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../config/firebase";
import { useLibrary, importGuest } from "../store/favoriteStore";
import { B, Page, T, Brand, useUI, toast, confirm } from "../ui";
import { Logout } from "../components/Account";
export default function Profile() {
  const uid = useLibrary((s) => s.uid);
  return <Body key={uid || "guest"} />;
}
function Body() {
  const { t, c } = useUI(),
    u = auth.currentUser,
    d = useLibrary((s) => s.data),
    [display, Display] = useState(u?.displayName),
    [verified, V] = useState(u?.emailVerified);
  useFocusEffect(
    useCallback(() => {
      Display(u?.displayName);
      V(u?.emailVerified);
    }, [u]),
  );
  return (
    <Page>
      <Brand />
      <T size={30}>{display || (u ? t("Profile") : t("Guest"))}</T>
      {u ? (
        <>
          <T soft>{u.email}</T>
          <Avatar />
          <B
            label={t("Edit profile")}
            icon="pencil"
            on={() => router.push("/EditProfile")}
          />
          {verified ? (
            <T color={c.ok}>{t("Email verified")}</T>
          ) : (
            <>
              <B
                label={t("Send verification")}
                on={async () => {
                  await sendEmailVerification(u);
                  toast(t("Check your inbox"));
                }}
              />
              <B
                label={t("Check verification")}
                on={async () => {
                  await u.reload();
                  V(u.emailVerified);
                  if (!u.emailVerified) toast(t("Still pending"));
                }}
              />
            </>
          )}
          <B
            label={t("Import guest movies")}
            on={() =>
              confirm(
                t("Copy missing movies and ratings? Collections stay local."),
                async () => {
                  await importGuest();
                  toast(t("Imported"));
                },
              )
            }
          />
        </>
      ) : (
        <>
          <B label={t("Sign in")} active on={() => router.push("/Login")} />
          <B label={t("Register")} on={() => router.push("/Register")} />
        </>
      )}
      <T heavy>
        {t("Favorites")} · {d.favorites?.length ?? "—"} {t("Watched")} ·{" "}
        {d.watched?.length ?? "—"}
      </T>
      <B
        label={t("My tickets")}
        icon="ticket-outline"
        on={() => router.push("/Tickets")}
      />
      <B
        label={t("FilmX Wrapped")}
        icon="sparkles-outline"
        on={() => router.push("/Wrapped")}
      />
      <B
        label={t("Achievements")}
        icon="ribbon-outline"
        on={() => router.push("/Achievements")}
      />
      <B
        icon="finger-print"
        label={t("Movie DNA")}
        on={() => router.push("/DNA")}
      />
      <B
        icon="settings-outline"
        label={t("Settings")}
        on={() => router.push("/Settings")}
      />
      {u && <Logout />}
    </Page>
  );
}
