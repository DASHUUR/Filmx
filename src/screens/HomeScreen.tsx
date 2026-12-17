import { useCallback, useState, useEffect, useRef } from "react";
import {
  View,
  ScrollView,
  RefreshControl,
  useWindowDimensions,
  AppState,
} from "react-native";
import { router, useIsFocused, useFocusEffect } from "expo-router";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
  useAnimatedStyle,
  SharedValue,
  FadeInDown,
} from "react-native-reanimated";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { auth } from "../config/firebase";
import { Item, genres, ids, dna, ratingText } from "../model";
import { detail, trailer, useFeed } from "../catalog";
import { useLibrary, save } from "../store/favoriteStore";
import { Row, Chips } from "../components/Feed";
import {
  Art,
  B,
  Brand,
  T,
  Page,
  Card,
  State,
  Loading,
  Rail,
  useUI,
  row,
  pad,
  open,
} from "../ui";
import { useExtras } from "../store/extras";
function Slide({
  m,
  x,
  i,
  w,
}: {
  m: Item;
  x: SharedValue<number>;
  i: number;
  w: number;
}) {
  const { t, genre, low } = useUI(),
    saved = useLibrary((s) => s.data.watchlist?.some((a) => a.id === m.id));
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: low ? 0 : (x.value - i * w) * 0.25 }],
  }));
  return (
    <View
      style={{
        width: w,
        overflow: "hidden",
        justifyContent: "flex-end",
        minHeight: 400,
      }}
    >
      <Animated.View style={[{ position: "absolute", inset: 0 }, motion]}>
        <Art
          src={m.backdrop_path || m.poster_path}
          height={460}
          wide
          round={0}
        />
      </Animated.View>
      <LinearGradient
        colors={["transparent", "#09090Fe6", "#09090F"]}
        style={{ padding: 20, paddingTop: 96, gap: 14 }}
      >
        <B label={m.title} on={() => open(m)}>
          <T color="white" size={32} lines={3}>
            {m.title}
          </T>
        </B>
        <T color="#F5F5FA" size={14}>
          ★ {ratingText(m.vote_average)} · {m.release_date?.slice(0, 4)}{" "}
          {ids(m).slice(0, 2).map(genre).join(" / ")}
        </T>
        <View style={row}>
          <B
            label={t("Trailer")}
            icon="play"
            active
            on={async () =>
              trailer(await detail(m.id, false, new AbortController().signal))
            }
          />
          <B
            label={t("Watchlist")}
            icon={saved ? "checkmark" : "add"}
            on={() => save("watchlist", m)}
          />
        </View>
      </LinearGradient>
    </View>
  );
}
function Hero({ movies }: { movies: Item[] }) {
  const { width } = useWindowDimensions(),
    w = Math.min(width, 820),
    [i, I] = useState(0),
    [pause, P] = useState(false),
    [active, A] = useState(true),
    focused = useIsFocused(),
    ref = useRef<React.ComponentRef<typeof ScrollView>>(null),
    x = useSharedValue(0),
    { c, low } = useUI();
  const scroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => A(s === "active"));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!active || pause || !focused || low || movies.length < 2) return;
    const timer = setTimeout(
      () =>
        ref.current?.scrollTo({
          x: ((i + 1) % movies.length) * w,
          animated: true,
        }),
      6500,
    );
    return () => clearTimeout(timer);
  }, [active, pause, focused, low, i, movies.length, w]);
  return (
    <View style={{ width: w, alignSelf: "center", gap: 12 }}>
      <Animated.ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        onTouchStart={() => P(true)}
        onTouchEnd={() => P(false)}
        onTouchCancel={() => P(false)}
        onScroll={scroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) =>
          I(Math.round(e.nativeEvent.contentOffset.x / w))
        }
        showsHorizontalScrollIndicator={false}
      >
        {movies.map((m, j) => (
          <Slide key={m.id} m={m} w={w} i={j} x={x} />
        ))}
      </Animated.ScrollView>
      <View style={[row, { justifyContent: "center" }]}>
        {movies.map((m, j) => (
          <Animated.View
            key={m.id}
            style={{
              transitionDuration: low ? 0 : 260,
              width: i === j ? 26 : 6,
              height: 6,
              borderRadius: 4,
              backgroundColor: i === j ? c.accent : c.muted,
            }}
          />
        ))}
      </View>
    </View>
  );
}
export default function Home() {
  const { t, genre, low } = useUI(),
    d = useLibrary((s) => s.data),
    user = auth.currentUser,
    feed = useFeed("/trending/movie/day"),
    [g, G] = useState(28),
    [refresh, Refresh] = useState(0);
  const [av, Av] = useState(user?.photoURL),
    [displayName, Name] = useState(user?.displayName);
  useFocusEffect(
    useCallback(() => {
      Av(user?.photoURL);
      Name(user?.displayName);
    }, [user]),
  );
  const taste = useExtras();
  const keys = Object.keys(genres).map(Number),
    fav =
      taste.genres[0] ||
      dna(
        [...(d.favorites || []), ...taste.picks],
        d.watched || [],
        d.ratings || [],
      ).genres[0]?.id;
  return (
    <Page flat>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={feed.busy && refresh > 0}
            onRefresh={() => {
              Refresh((value) => value + 1);
              feed.retry();
            }}
          />
        }
      >
        <View style={[pad, row, { justifyContent: "space-between" }]}>
          <Brand />
          <B
            label={displayName || t("Profile")}
            icon={
              (["planet", "moon", "sparkles", "film", "rocket"] as const).find(
                (x) => av === "filmx://" + x,
              ) || "person-circle"
            }
            on={() => router.navigate("/Profile")}
          >
            {taste.photo && taste.uid === user?.uid ? (
              <Image
                source={{ uri: taste.photo }}
                style={{ width: 48, height: 48, borderRadius: 24 }}
              />
            ) : undefined}
          </B>
        </View>
        {feed.error ? (
          <State retry={feed.retry} />
        ) : feed.busy ? (
          <Loading />
        ) : (
          <Hero key={`hero:${refresh}`} movies={feed.movies.slice(0, 5)} />
        )}
        <Animated.View
          key={`sections:${refresh}`}
          entering={low ? undefined : FadeInDown.duration(300)}
          style={[pad, { gap: 28 }]}
        >
          {user && displayName && (
            <T size={22}>
              {t("Welcome, ")}
              {displayName}
            </T>
          )}
          <Row
            title={t("Trending today")}
            url="/trending/movie/day"
            avoid={feed.movies.slice(0, 5)}
          />
          <Row
            title={t("Popular movies")}
            url="/movie/popular"
            avoid={feed.movies.slice(0, 15)}
          />
          <Row title={t("Top rated")} url="/movie/top_rated" />
          <Row title={t("Coming soon")} url="/movie/upcoming" />
          <Row
            title={t("For you")}
            url="/discover/movie"
            g={fav}
            avoid={feed.movies.slice(0, 10)}
            personal
          />
          {!!d.history?.length && (
            <>
              <View style={[row, { justifyContent: "space-between" }]}>
                <T size={22}>{t("Recently viewed")}</T>
                <B
                  label={t("See all")}
                  on={() =>
                    router.push({
                      pathname: "/Browse",
                      params: { url: "history" },
                    })
                  }
                />
              </View>
              <Rail>
                {d.history.slice(0, 20).map((m) => (
                  <Card m={m} key={m.id} />
                ))}
              </Rail>
            </>
          )}
          <Chips
            items={keys.map(genre)}
            index={keys.indexOf(g)}
            select={(i) => G(keys[i])}
          />
          <Row title={genre(g)} url="/discover/movie" g={g} />
        </Animated.View>
      </ScrollView>
    </Page>
  );
}
