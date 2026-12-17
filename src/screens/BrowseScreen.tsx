import { useLocalSearchParams } from "expo-router";
import { base, useFeed } from "../catalog";
import { useExtras } from "../store/extras";
import { View } from "react-native";
import { Card, B, confirm, State, toast, Page, useUI } from "../ui";
import { clearHistory, save, useLibrary } from "../store/favoriteStore";
import { useState } from "react";
import { Grid } from "../components/Feed";
import { recommend } from "../model";
export default function Browse() {
  const { url, g, title, personal } = useLocalSearchParams<{
    url: string;
    g: string;
    title: string;
    personal: string;
  }>();
  if (url === "history") return <History />;
  return <Remote url={url} g={g} title={title} personal={personal} />;
}
function Remote({
  url,
  g,
  title,
  personal,
}: {
  url: string;
  g: string;
  title: string;
  personal: string;
}) {
  const safe =
    /^\/(movie\/(popular|upcoming|top_rated|\d+\/(similar|recommendations))|discover\/movie|trending\/movie\/day)$/.test(
      url,
    );
  const feed = useFeed(safe ? url : "/movie/popular", {
    ...base,
    genre: Number(g),
  });
  const { genres, picks } = useExtras();
  const d = useLibrary((s) => s.data);
  return (
    <Page flat title={title || "FilmX"}>
      <Grid
        feed={{
          ...feed,
          movies:
            personal === "1"
              ? recommend(
                  feed.movies,
                  d.favorites || [],
                  d.watched || [],
                  d.ratings || [],
                  genres,
                  picks,
                )
              : feed.movies,
        }}
      />
    </Page>
  );
}
function History() {
  const { t } = useUI(),
    [limit, more] = useState(30),
    items = useLibrary((s) => s.data.history) || [];
  return (
    <Page title={t("Recently viewed")}>
      {items.length ? (
        <>
          <B
            label={t("Clear all")}
            on={() => confirm(t("Clear history?"), clearHistory)}
          />
          {items.slice(0, limit).map((m) => (
            <View key={m.id}>
              <Card m={m} list />
              <B
                label={t("Remove ") + m.title}
                icon="trash-outline"
                on={async () => {
                  await save("history", m, false);
                  toast(t("Removed"), () =>
                    save("history", m, true, false, true),
                  );
                }}
              />
            </View>
          ))}
          {limit < items.length && (
            <B label={t("Load more")} on={() => more(limit + 30)} />
          )}
        </>
      ) : (
        <State />
      )}
    </Page>
  );
}
