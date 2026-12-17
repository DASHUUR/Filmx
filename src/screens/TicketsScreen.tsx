import { useRef, useState } from "react";
import { View, Share, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Animated, { FadeInUp } from "react-native-reanimated";
import { useLibrary, save } from "../store/favoriteStore";
import { useExtras, updateExtras } from "../store/extras";
import { ticketId, validDate, ids, Item } from "../model";
import { calendarDate } from "../time";
import {
  T,
  B,
  Page,
  Art,
  Brand,
  LibraryStatus,
  row,
  useUI,
  back,
  toast,
  confirm,
} from "../ui";
export default function Tickets() {
  const { id } = useLocalSearchParams<{ id?: string }>(),
    { t } = useUI(),
    s = useLibrary(),
    extra = useExtras();
  const title = t("My tickets"),
    movies = (s.data.watched || []).filter(
      (m) => !extra.hidden.includes(ticketId(m)),
    ),
    film = movies.find((x) => String(x.id) === id);
  if (!s.ready)
    return (
      <Page title={title}>
        <LibraryStatus />
      </Page>
    );
  if (film) return <Ticket m={film} />;
  return (
    <Page title={title}>
      <T soft>{t("A personal souvenir for every film you mark watched.")}</T>
      {!movies.length && (
        <B label={t("Discover")} on={() => router.navigate("/Discover")} />
      )}
      {movies.map((m) => (
        <B
          label={m.title}
          key={m.id}
          on={() => router.push({ pathname: "/Tickets", params: { id: m.id } })}
        >
          <View style={row}>
            <Art src={m.poster_path} width={78} />
            <View style={{ flex: 1, gap: 8 }}>
              <T heavy>{m.title}</T>
              <T soft size={12}>
                {ticketId(m)}
              </T>
            </View>
          </View>
        </B>
      ))}
    </Page>
  );
}
function Ticket({ m }: { m: Item }) {
  const { t, c, genre, mn, low } = useUI(),
    ref = useRef<React.ComponentRef<typeof View>>(null),
    s = useExtras(),
    [busy, S] = useState(false);
  const date = validDate(m),
    score =
      useLibrary((s) => s.data.ratings?.find((x) => x.id === m.id)?.score) || 0;
  async function exportImage(share: boolean) {
    S(true);
    try {
      const { captureRef } = await import("react-native-view-shot");
      const raw = await captureRef(ref, {
        format: "png",
        quality: 1,
        result: "tmpfile",
      });
      const uri = raw.startsWith("file:") ? raw : "file://" + raw;
      if (share) {
        const sharing = await import("expo-sharing");
        if (!(await sharing.isAvailableAsync())) throw Error();
        await sharing.shareAsync(uri, {
          mimeType: "image/png",
          UTI: "public.png",
        });
      } else {
        const media = await import("expo-media-library/legacy");
        if (
          (Platform.OS === "ios" || Number(Platform.Version) < 29) &&
          !(await media.requestPermissionsAsync(true, ["photo"])).granted
        ) {
          toast(t("Photo access was denied"));
          return;
        }
        await media.saveToLibraryAsync(uri);
        toast(t("Saved"));
      }
    } catch {
      if (share)
        await Share.share({
          message: "FilmX · " + m.title + " · " + ticketId(m),
        });
      else toast(t("Image export needs a compatible app build"));
    } finally {
      S(false);
    }
  }
  return (
    <Page title={t("My tickets")}>
      <Animated.View
        entering={low ? undefined : FadeInUp.springify().damping(18)}
      >
        <View
          ref={ref}
          collapsable={false}
          style={{
            backgroundColor: c.card,
            borderRadius: 24,
            overflow: "hidden",
          }}
        >
          <Art
            src={m.backdrop_path || m.poster_path}
            height={206}
            wide
            round={0}
          />
          <View style={{ padding: 20, gap: 12 }}>
            <Brand />
            <T size={26}>{m.title}</T>
            <T color={c.alt}>{ids(m).map(genre).join(" · ")}</T>
            <T>
              {calendarDate(date, mn, true) || t("Watch date unknown")} ·{" "}
              {m.runtime ? m.runtime + t(" min") : "—"}
            </T>
            <T color={c.gold}>
              {score && Number.isInteger(score) && score > 0 && score <= 5
                ? "★".repeat(score)
                : t("Not rated")}
            </T>
          </View>
          <View
            style={{
              borderTopWidth: 2,
              borderStyle: "dashed",
              borderColor: c.muted,
            }}
          />
          <View style={{ padding: 20, gap: 6 }}>
            <T heavy>{ticketId(m)}</T>
            <T soft size={12}>
              {t("Souvenir only · Not valid for admission")}
            </T>
          </View>
        </View>
      </Animated.View>
      <View style={row}>
        {[1, 2, 3, 4, 5].map((n) => (
          <B
            key={n}
            bare
            label={n + " / 5"}
            active={n <= score}
            icon="star"
            on={() => save("ratings", { ...m, score: n }, n !== score)}
          />
        ))}
      </View>
      <B
        icon="share-outline"
        label={t("Share")}
        active
        disabled={busy}
        on={() => exportImage(true)}
      />
      <B
        icon="download-outline"
        disabled={busy}
        label={t("Save image")}
        on={() => exportImage(false)}
      />
      <B
        label={t("Remove ticket")}
        on={() =>
          confirm(
            t("Remove souvenir? Your watched record stays."),
            async () => {
              await updateExtras({ hidden: [...s.hidden, ticketId(m)] }, s.uid);
              back();
            },
          )
        }
      />
    </Page>
  );
}
