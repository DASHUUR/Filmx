import { FlatList, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { base, Filters, useFeed } from "../catalog";
import { genres, Item, recommend } from "../model";
import { useLibrary } from "../store/favoriteStore";
import { T, B, Field, Loading, Card, Rail, State, row, useUI } from "../ui";
import { useExtras } from "../store/extras";
export function Chips({
  items,
  index,
  select,
  wrap = false,
}: {
  wrap?: boolean;
  items: string[];
  index: number;
  select: (i: number) => void;
}) {
  // These fixed option slots are selected by index, independent of translation.
  if (wrap)
    return (
      <View style={row}>
        {items.map((x, i) => (
          <B
            key={`option:${i}`}
            label={x}
            active={index === i}
            on={() => select(i)}
          />
        ))}
      </View>
    );
  return (
    <Rail>
      {items.map((x, i) => (
        <B
          key={`option:${i}`}
          active={index === i}
          label={x}
          on={() => select(i)}
        />
      ))}
    </Rail>
  );
}
export function Options({ f, set }: { f: Filters; set: (f: Filters) => void }) {
  const { t, genre } = useUI(),
    keys = [0, ...Object.keys(genres).map(Number)],
    times = [0, 90, 120, 150],
    sorts = [
      "popularity.desc",
      "vote_average.desc",
      "primary_release_date.desc",
    ];
  return (
    <>
      <T heavy>{t("Genre")}</T>
      <Chips
        items={keys.map((x) => (x ? genre(x) : t("All")))}
        index={keys.indexOf(f.genre)}
        select={(i) => set({ ...f, genre: keys[i] })}
      />
      <Field
        placeholder={t("Release year")}
        value={f.year}
        maxLength={4}
        keyboardType="number-pad"
        onChangeText={(year) => set({ ...f, year: year.replace(/\D/g, "") })}
      />
      <T heavy>{t("Minimum rating")}</T>
      <Chips
        items={["—", "5 ★", "6 ★", "7 ★", "8 ★", "9 ★"]}
        index={f.rating ? f.rating - 4 : 0}
        select={(i) => set({ ...f, rating: i ? i + 4 : 0 })}
      />
      <T heavy>{t("Runtime in minutes")}</T>
      <Chips
        items={times.map((n) => (n ? "< " + n : t("Any")))}
        index={times.indexOf(f.time)}
        select={(i) => set({ ...f, time: times[i] })}
      />
      <Chips
        items={[t("Popularity"), t("Rating"), t("Release date")]}
        index={sorts.indexOf(f.sort)}
        select={(i) => set({ ...f, sort: sorts[i] })}
      />
      <B label={t("Reset")} on={() => set(base)} />
    </>
  );
}
export type Feed = ReturnType<typeof useFeed>;
export function Grid({
  feed,
  header,
}: {
  feed: Feed;
  header?: React.ReactElement;
}) {
  const { width } = useWindowDimensions(),
    cols = Math.max(2, Math.floor(width / 122)),
    { t } = useUI();
  return (
    <FlatList
      key={cols}
      data={feed.movies}
      keyboardShouldPersistTaps="handled"
      numColumns={cols}
      contentContainerStyle={{ padding: 16, gap: 20 }}
      columnWrapperStyle={{ gap: 12 }}
      ListHeaderComponent={header}
      keyExtractor={(m) => String(m.id)}
      renderItem={({ item }) => (
        <Card m={item} w={Math.floor((width - 32 - 12 * (cols - 1)) / cols)} />
      )}
      ListFooterComponent={
        feed.error ? (
          <State retry={feed.retry} />
        ) : feed.busy ? (
          <Loading />
        ) : feed.more ? (
          <B label={t("Load more")} on={feed.next} />
        ) : !feed.movies.length ? (
          <State />
        ) : undefined
      }
    />
  );
}
export function Row({
  title,
  url,
  g = 0,
  avoid = [],
  personal = false,
}: {
  title: string;
  url: string;
  g?: number;
  avoid?: Item[];
  personal?: boolean;
}) {
  const feed = useFeed(url, { ...base, genre: g }),
    { t } = useUI(),
    data = useLibrary((s) => s.data);
  const { genres, picks } = useExtras();
  const pool = personal
    ? recommend(
        feed.movies,
        data.favorites || [],
        data.watched || [],
        data.ratings || [],
        genres,
        picks,
      )
    : feed.movies;
  const filtered = pool.filter((m) => !avoid.some((x) => x.id === m.id));
  return (
    <View style={{ gap: 12 }}>
      <View style={[row, { justifyContent: "space-between" }]}>
        <T size={21}>{title}</T>
        <B
          label={t("See all")}
          on={() =>
            router.push({
              pathname: "/Browse",
              params: { url, g, title, personal: +personal },
            })
          }
        />
      </View>
      {feed.busy ? (
        <Loading />
      ) : feed.error ? (
        <State retry={feed.retry} />
      ) : !pool.length ? (
        <State />
      ) : (
        <Rail>
          {(filtered.length >= 5 ? filtered : pool).slice(0, 10).map((m) => (
            <Card key={m.id} m={m} />
          ))}
        </Rail>
      )}
    </View>
  );
}
