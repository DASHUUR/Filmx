import { router } from "expo-router";
import { auth } from "../config/firebase";
import { searches, clearHistory, useLibrary } from "../store/favoriteStore";
import { B, Page, T, useUI, usePrefs, configure, confirm } from "../ui";
import { Logout } from "../components/Account";
import { Chips } from "../components/Feed";
export default function Settings() {
  const { t, mn } = useUI(),
    { theme, reduce } = usePrefs(),
    uid = useLibrary((s) => s.uid);
  const themes = ["system", "dark", "light"] as const;
  return (
    <Page title={t("Settings")}>
      <T heavy>{t("Language")}</T>
      <Chips
        items={["English", "Монгол"]}
        index={+mn}
        select={(i) => configure({ mn: !!i })}
      />
      <B
        icon="options-outline"
        label={t("Movie preferences")}
        on={() => router.push("/Taste")}
      />
      <T heavy>{t("Appearance")}</T>
      <Chips
        items={[t("System"), t("Dark"), t("Light")]}
        index={themes.indexOf(theme)}
        select={(i) => configure({ theme: themes[i] })}
      />
      <B
        active={reduce}
        label={t("Reduce motion")}
        on={() => configure({ reduce: !reduce })}
      />
      <B
        label={t("Clear searches")}
        on={() => confirm(t("Clear searches?"), () => searches())}
      />
      <B
        label={t("Clear recently viewed")}
        on={() => confirm(t("Clear history?"), clearHistory)}
      />
      <T heavy>{auth.currentUser?.email || t("Guest")}</T>
      {uid && <Logout />}
      <T size={22}>FilmX · 1.0.0</T>
      <T soft>
        {t("Discover movies, build collections and find a film together.")}
      </T>
      <T soft>
        {t(
          "This product uses the TMDB API but is not endorsed or certified by TMDB.",
        )}
      </T>
    </Page>
  );
}
