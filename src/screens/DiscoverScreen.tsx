import { useExtras } from "../store/extras";
import { useEffect, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { base, useFeed } from "../catalog";
import { useLibrary, save } from "../store/favoriteStore";
import { Item, recommend, dna } from "../model";
import {
  T,
  B,
  Art,
  Page,
  Sheet,
  row,
  State,
  Loading,
  open,
  useUI,
  fail,
  toast,
  Card,
  Rail,
} from "../ui";
import { Options, Chips } from "../components/Feed";
function Swipe({ pool, next }: { pool: Item[]; next: () => void }) {
  const [done, D] = useState<number[]>([]),
    [last, L] = useState<{ m: Item; added: boolean }>(),
    lock = useSharedValue(false);
  const { width } = useWindowDimensions(),
    { t, low, c } = useUI(),
    x = useSharedValue(0);
  const choices = pool.filter((m) => !done.includes(m.id)),
    m = choices[0];
  useEffect(() => {
    if (choices.length < 4) next();
  }, [choices.length, next]);
  async function choose(right: boolean) {
    if (!m || lock.get()) return;
    lock.set(true);
    const added =
      right &&
      !useLibrary.getState().data.watchlist?.some((a) => a.id === m.id);
    try {
      if (added) await save("watchlist", m, true);
      L({ m, added });
      D((old) => [...old, m.id]);
      if (right) toast(t("In watchlist"));
    } catch {
      fail();
    } finally {
      x.set(0);
      lock.set(false);
    }
  }
  function dismiss(right: boolean) {
    if (low) {
      void choose(right);
      return;
    }
    x.set(
      withTiming(right ? width : -width, { duration: 220 }, (ok) => {
        if (ok) scheduleOnRN(choose, right);
      }),
    );
  }
  const pan = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-18, 18])
    .onUpdate((e) => {
      x.value = e.translationX;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) > width * 0.24)
        scheduleOnRN(dismiss, e.translationX > 0);
      else x.value = withSpring(0);
    })
    .onFinalize((_, ok) => {
      if (!ok) x.value = withSpring(0);
    });
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { rotate: low ? "0deg" : x.value / 22 + "deg" },
    ],
  }));
  const yes = useAnimatedStyle(() => ({
      opacity: Math.min(1, Math.max(0, x.value / 90)),
    })),
    no = useAnimatedStyle(() => ({
      opacity: Math.min(1, Math.max(0, -x.value / 90)),
    }));
  return (
    <>
      {m ? (
        <>
          <View
            style={{
              alignSelf: "center",
              width: Math.min(width - 64, 290),
              marginTop: 16,
            }}
          >
            {choices[1] && (
              <View
                style={{ position: "absolute", top: -12, left: 12, right: 12 }}
              >
                <Art src={choices[1].poster_path} />
              </View>
            )}
            <GestureDetector gesture={pan}>
              <Animated.View style={style}>
                <B label={m.title} on={() => open(m)}>
                  <Art src={m.poster_path} />
                </B>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    yes,
                    {
                      position: "absolute",
                      top: 20,
                      left: 16,
                      backgroundColor: c.bg,
                      padding: 12,
                    },
                  ]}
                >
                  <T color={c.ok}>{t("Save")}</T>
                </Animated.View>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    no,
                    {
                      position: "absolute",
                      top: 20,
                      right: 16,
                      backgroundColor: c.bg,
                      padding: 12,
                    },
                  ]}
                >
                  <T color={c.error}>{t("Skip")}</T>
                </Animated.View>
              </Animated.View>
            </GestureDetector>
          </View>
          <T size={22}>{m.title}</T>
          <View style={row}>
            <B icon="close" label={t("Skip")} on={() => dismiss(false)} />
            <B
              active
              icon="add"
              label={t("Watchlist")}
              on={() => dismiss(true)}
            />
          </View>
        </>
      ) : (
        <State />
      )}
      {last && (
        <B
          label={t("Undo")}
          on={async () => {
            if (last.added) await save("watchlist", last.m, false);
            D(done.filter((x) => x !== last.m.id));
            L(undefined);
          }}
        />
      )}
    </>
  );
}
function Reel({ pool, single }: { pool: Item[]; single: boolean }) {
  const { t, low } = useUI(),
    [recent, R] = useState<number[]>([]),
    [spin, S] = useState(false),
    [cards, C] = useState<Item[]>([]),
    x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  const selected = cards[cards.length - 1];
  function spinNow() {
    const available = pool.filter((m) => !recent.includes(m.id)),
      a = available.length ? available : pool;
    if (!a.length) return;
    const m = a[single ? 0 : Math.floor(Math.random() * a.length)];
    const reel = low || single ? [m] : [...pool.slice(0, 9), m];
    C(reel);
    R([m.id, ...recent].slice(0, Math.min(6, pool.length - 1)));
    x.set(0);
    if (reel.length > 1) {
      S(true);
      x.set(
        withTiming(
          -220 * (reel.length - 1),
          { duration: 1500, easing: Easing.out(Easing.cubic) },
          () => scheduleOnRN(S, false),
        ),
      );
    }
  }
  return (
    <>
      <B
        active
        disabled={spin}
        icon="shuffle"
        label={
          single ? t("Surprise me") : selected ? t("Spin again") : t("Spin")
        }
        on={spinNow}
      />
      {!!cards.length && (
        <View style={{ width: 220, alignSelf: "center", overflow: "hidden" }}>
          <Animated.View
            style={[style, { flexDirection: "row", width: cards.length * 220 }]}
          >
            {cards.map((m, i) => (
              <Art
                key={`${i === cards.length - 1 ? "winner" : "reel"}:${m.id}`}
                src={m.poster_path}
                width={220}
              />
            ))}
          </Animated.View>
        </View>
      )}
      {selected && !spin && (
        <>
          <T size={22}>{selected.title}</T>
          <B label={t("View details")} on={() => open(selected)} />
          <B
            label={t("Add to watchlist")}
            on={async () => {
              await save("watchlist", selected, true);
              toast(t("Saved"));
            }}
          />
        </>
      )}
    </>
  );
}
export default function Discover() {
  const uid = useLibrary((s) => s.uid);
  return <Modes key={uid || "guest"} />;
}
function Modes() {
  const taste = useExtras();
  const { t, genre } = useUI(),
    [mode, M] = useState(0),
    [mood, H] = useState(0),
    [f, F] = useState(base),
    [show, S] = useState(false),
    d = useLibrary((s) => s.data);
  const moods = [
    t("Happy"),
    t("Relaxed"),
    t("Romantic"),
    t("Excited"),
    t("Emotional"),
    t("Curious"),
    t("Adventurous"),
    t("Scared"),
    t("Inspired"),
    t("Unexpected"),
  ];
  const g = [35, 16, 10749, 28, 18, 9648, 12, 27, 99, 878][mood];
  const fav = d.favorites || [],
    watched = d.watched || [],
    ratings = d.ratings || [],
    pref =
      taste.genres[0] ||
      dna([...fav, ...taste.picks], watched, ratings).genres[0]?.id;
  const filters =
    mode === 0
      ? { ...base, genre: g, rating: 6 }
      : mode === 4
        ? { ...base, time: f.time, genre: pref || 0 }
        : mode === 1
          ? base
          : f;
  const feed = useFeed("/discover/movie", filters),
    pool = recommend(
      feed.movies,
      fav,
      watched,
      ratings,
      taste.genres,
      taste.picks,
    );
  return (
    <Page>
      <T size={32}>{t("Discover")}</T>
      <B
        active
        icon="people"
        label={t("Movie Match · Choose together")}
        on={() => router.push("/Match")}
      />
      <B
        icon="moon-outline"
        label={t("Movie Night")}
        on={() => router.push("/Night")}
      />
      <Chips
        items={[t("Mood"), t("Swipe"), t("Roulette"), t("Time"), t("Surprise")]}
        index={mode}
        select={(i) => {
          M(i);
          F(base);
        }}
      />
      {mode === 0 && (
        <>
          <T size={22}>{t("How do you feel?")}</T>
          <View style={row}>
            {moods.map((label, i) => (
              <B
                key={`mood:${i}`}
                label={label}
                active={mood === i}
                on={() => H(i)}
              />
            ))}
          </View>
          <T soft>
            {moods[mood]} → {genre(g)} · 6+ ★ ·{" "}
            {t("Ranked by your genres and TMDB votes")}
          </T>
        </>
      )}
      {mode === 2 && <B label={t("Filters")} on={() => S(true)} />}
      {mode >= 3 && (
        <>
          <T size={22}>{t("How much time do you have?")}</T>
          <Chips
            items={[t("Any"), "< 90", "< 120", "< 150"]}
            index={[0, 90, 120, 150].indexOf(f.time)}
            select={(i) => F({ ...base, time: [0, 90, 120, 150][i] })}
          />
        </>
      )}
      {show && (
        <Sheet close={() => S(false)}>
          <Options f={f} set={F} />
        </Sheet>
      )}
      {feed.error ? (
        <State retry={feed.retry} />
      ) : feed.busy && !feed.movies.length ? (
        <Loading />
      ) : mode === 1 ? (
        <Swipe pool={pool} next={feed.next} />
      ) : !pool.length ? (
        <State />
      ) : mode === 2 || mode === 4 ? (
        <Reel
          key={JSON.stringify(filters) + mode}
          pool={pool}
          single={mode === 4}
        />
      ) : (
        <Rail>
          {pool.map((m) => (
            <Card key={m.id} m={m} w={190} />
          ))}
        </Rail>
      )}
      {feed.more && mode !== 1 && <B label={t("More movies")} on={feed.next} />}
    </Page>
  );
}
