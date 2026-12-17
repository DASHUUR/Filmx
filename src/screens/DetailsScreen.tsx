import { useState, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View, Share } from "react-native";
import { Collections, useWatched } from "../components/Actions";
import { router, useLocalSearchParams } from "expo-router";
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { detail, Details, trailer } from "../catalog";
import { useLibrary, save } from "../store/favoriteStore";
import { ids, unique, ratingText } from "../model";
import { calendarDate } from "../time";
import {
  Art,
  T,
  B,
  Rail,
  Page,
  Loading,
  LibraryStatus,
  State,
  useUI,
  pad,
  back,
  toast,
  fail,
} from "../ui";
import Comments from "../components/CommentSection";
import { Row } from "../components/Feed";
export default function DetailsScreen() {
  const inset = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>(),
    { t, c, mn, low, genre } = useUI(),
    [m, M] = useState<Details>(),
    [err, E] = useState(false),
    [r, R] = useState(0),
    [more, A] = useState(false),
    [sheet, S] = useState(false),
    mark = useWatched();
  const { uid, data, ready, failed, cached, unavailable } = useLibrary(),
    readOnly = !ready || cached,
    titleBottom = useSharedValue(420),
    y = useSharedValue(0);
  const scroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const bg = useAnimatedStyle(() => ({
    transform: [{ translateY: low ? 0 : Math.max(0, y.value) * 0.34 }],
    opacity: 1 - Math.min(1, y.value / 320),
  }));
  const header = useAnimatedStyle(() => ({
    opacity: Math.min(
      1,
      Math.max(0, (y.value - titleBottom.value) / (low ? 1 : 44)),
    ),
  }));
  useEffect(() => {
    const ctrl = new AbortController();
    if (!/^\d+$/.test(id)) return;
    detail(+id, mn, ctrl.signal)
      .then((d) => {
        if (!ctrl.signal.aborted) M(d);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) E(true);
      });
    return () => ctrl.abort();
  }, [id, mn, r]);
  useEffect(() => {
    if (
      ready &&
      !cached &&
      !unavailable?.includes("history") &&
      m &&
      !m.offline &&
      m.id === +id
    )
      save("history", m, true).catch(fail);
  }, [ready, m, id, uid, cached, unavailable]);
  if (!/^\d+$/.test(id))
    return (
      <Page title="FilmX">
        <State />
      </Page>
    );
  if (!m)
    return (
      <Page title="FilmX">
        {err ? (
          <State
            retry={() => {
              E(false);
              R(r + 1);
            }}
          />
        ) : (
          <Loading />
        )}
      </Page>
    );
  const director = m.credits?.crew?.find((x) => x.job === "Director"),
    score = data.ratings?.find((x) => x.id === m.id)?.score || 0;
  return (
    <Page flat>
      <View
        style={{
          paddingHorizontal: 12,
          paddingVertical: 4,
          backgroundColor: c.bg,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <B label={t("Back")} bare icon="arrow-back" on={back} />
        <Animated.View
          style={[header, { flex: 1, minWidth: 0, paddingHorizontal: 4 }]}
        >
          <T lines={1} heavy>
            {m.title}
          </T>
        </Animated.View>
        <B
          bare
          icon="share-outline"
          label={t("Share")}
          on={() =>
            Share.share({
              message: m.title + " https://www.themoviedb.org/movie/" + m.id,
            })
          }
        />
      </View>
      <Animated.ScrollView
        style={{ flex: 1 }}
        scrollEventThrottle={16}
        onScroll={scroll}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={bg}>
          <Art
            src={m.backdrop_path || m.poster_path}
            height={290}
            wide
            round={0}
          />
        </Animated.View>
        <View
          style={[
            pad,
            { backgroundColor: c.bg, paddingBottom: 64 + inset.bottom },
          ]}
        >
          <View
            onLayout={({ nativeEvent }) => {
              titleBottom.value =
                290 + nativeEvent.layout.y + nativeEvent.layout.height;
            }}
            style={{ flexDirection: "row", gap: 16, alignItems: "center" }}
          >
            <View style={{ marginTop: -54 }}>
              <Art src={m.poster_path} width={108} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <T size={25}>{m.title}</T>
              {m.original_title && m.original_title !== m.title && (
                <T soft>{m.original_title}</T>
              )}
              <T soft>
                {m.release_date?.slice(0, 4)}{" "}
                {m.runtime ? " · " + m.runtime + t(" min") : ""}
              </T>
              <T color={c.gold}>
                ★ {ratingText(m.vote_average)}{" "}
                {m.vote_count ? "(" + m.vote_count + ")" : ""}
              </T>
            </View>
          </View>
          {m.offline && (
            <B label={t("Saved copy · Retry")} on={() => R(r + 1)} />
          )}
          <T soft>
            {[
              calendarDate(m.release_date, mn),
              m.production_countries?.map((x) => x.name).join(", "),
              m.spoken_languages
                ?.map((x) => x.name || x.english_name)
                .join(", "),
            ]
              .filter(Boolean)
              .join(" · ")}
          </T>
          <T color={c.alt}>{ids(m).map(genre).join("  /  ")}</T>
          <B
            active
            icon="play"
            label={
              m.videos?.results?.some(
                (v) => v.type === "Trailer" && v.site === "YouTube",
              )
                ? t("Watch trailer")
                : t("Find trailer on YouTube")
            }
            on={() => trailer(m)}
          />
          {(!ready || failed) && <LibraryStatus />}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {(["favorites", "watchlist", "watched"] as const).map((l, i) => {
              const has = data[l]?.some((x) => x.id === m.id);
              return (
                <B
                  key={l}
                  tile
                  style={{ flexBasis: "46%", flexGrow: 1 }}
                  disabled={readOnly}
                  active={has}
                  label={[t("Favorite"), t("Watchlist"), t("Watched")][i]}
                  icon={
                    i === 0
                      ? has
                        ? "heart"
                        : "heart-outline"
                      : has
                        ? "checkmark"
                        : "add"
                  }
                  on={async () => {
                    if (l === "watched") return mark(m);
                    await save(l, m);
                    toast(has ? t("Removed") : t("Saved"));
                  }}
                />
              );
            })}
            <B
              tile
              style={{ flexBasis: "46%", flexGrow: 1 }}
              disabled={readOnly}
              label={t("Collection")}
              icon="albums-outline"
              on={() => S(true)}
            />
          </View>
          <View style={{ gap: 4 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <T heavy size={18}>
                {t("My rating")}
              </T>
              {!!score && (
                <T heavy color={c.gold}>
                  {score} / 5
                </T>
              )}
            </View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-evenly",
                backgroundColor: c.card,
                borderRadius: 16,
                paddingVertical: 4,
              }}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <B
                  key={n}
                  star
                  disabled={readOnly}
                  style={{ flex: 1 }}
                  label={n + " / 5"}
                  bare
                  icon={score >= n ? "star" : "star-outline"}
                  active={score >= n}
                  on={() => save("ratings", { ...m, score: n }, n !== score)}
                />
              ))}
            </View>
          </View>
          {score > 0 && (
            <B
              disabled={readOnly}
              label={t("Remove rating")}
              on={() => save("ratings", m, false)}
            />
          )}
          <T lines={more ? undefined : 4}>
            {m.overview || t("No overview available")}
          </T>
          {m.overview?.length > 80 && (
            <B label={more ? t("Less") : t("Read more")} on={() => A(!more)} />
          )}
          {director && (
            <T soft>
              {t("Directed by ")}
              {director.name}
            </T>
          )}
          {!!m.credits?.cast?.length && <T size={22}>{t("Cast")}</T>}
          <Rail>
            {unique(m.credits?.cast ?? [])
              .slice(0, 18)
              .map((p) => (
                <B
                  label={p.name}
                  key={p.id}
                  on={() =>
                    router.push({ pathname: "/Actor", params: { id: p.id } })
                  }
                >
                  <View style={{ width: 88, gap: 8 }}>
                    <Art
                      src={p.profile_path}
                      width={88}
                      height={88}
                      round={44}
                    />
                    <T size={13}>{p.name}</T>
                  </View>
                </B>
              ))}
          </Rail>
          <Row
            title={t("Similar movies")}
            url={"/movie/" + m.id + "/similar"}
          />
          <Row
            title={t("Recommended")}
            url={"/movie/" + m.id + "/recommendations"}
          />
          <Comments key={(uid || "guest") + m.id} movieId={m.id} />
        </View>
      </Animated.ScrollView>
      {sheet && <Collections close={() => S(false)} movies={[m]} />}
    </Page>
  );
}
