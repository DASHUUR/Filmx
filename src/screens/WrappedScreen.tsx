import { useState, useEffect } from "react";
import { View, Share, Pressable, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeInRight,
  LinearTransition,
} from "react-native-reanimated";
import { T, B, Page, Art, row, useUI, back, LibraryStatus } from "../ui";
import { useLibrary } from "../store/favoriteStore";
import { recap } from "../model";
import { Chips } from "../components/Feed";
export default function Wrapped() {
  const { t } = useUI(),
    { ready, uid } = useLibrary();
  return (
    <Page title={t("FilmX Wrapped")}>
      {ready ? <Story key={uid || "guest"} /> : <LibraryStatus />}
    </Page>
  );
}
function Story() {
  const { t, c, genre, low } = useUI(),
    [period, P] = useState(2),
    [i, I] = useState(0),
    [held, H] = useState(false),
    [tick, K] = useState(0),
    { width } = useWindowDimensions();
  const d = useLibrary((s) => s.data),
    r = recap(d, period),
    favorite = r.genres[0],
    label = favorite ? genre(favorite.id) : "—";
  const periods = [t("Month"), t("Year"), t("All time")];
  const summary = [
    t("FilmX Wrapped") + " · " + periods[period],
    t("Watched") + " · " + r.watchedCount,
    t("Known duration") + " · " + (r.minutes ? r.minutes + t(" min") : "—"),
    t("Genre") + " · " + label,
    r.top ? r.top.title + " · " + r.top.score + " / 5" : "",
  ]
    .filter(Boolean)
    .join("\n");
  const pages = [
    [t("Watched"), String(r.watchedCount)],
    [t("Known duration"), r.minutes ? r.minutes + t(" min") : "—"],
    [t("Genre"), label],
    [
      t("Highest rating"),
      r.top ? r.top.title + " · " + r.top.score + "/5" : "—",
    ],
    [t("Most watched decade"), String(r.decade || "—")],
    [t("Movie DNA"), favorite ? label + " " + t("enthusiast") : "—"],
    [t("Favorites"), String(r.favorites.length)],
    [periods[period], summary],
  ];
  const last = pages.length - 1,
    empty = !r.watchedCount && !r.top && !r.favorites.length;
  function go(n: number) {
    K(0);
    I(Math.max(0, Math.min(last, n)));
  }
  useEffect(() => {
    if (held || empty || low || i === last) return;
    const timer = setInterval(() => K((k) => k + 1), 100);
    return () => clearInterval(timer);
  }, [held, empty, low, i, last]);
  if (tick >= 55) {
    K(0);
    I(Math.min(last, i + 1));
  }
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY(30)
    .onEnd((e) => {
      if (e.translationY > 90) back();
    });
  const top =
    i === 3
      ? r.top
      : r.favorites[i % r.favorites.length] ||
        d.watched?.find(
          (x) => period === 2 || recap({ watched: [x] }, period).watchedCount,
        ) ||
        r.top;
  return (
    <>
      <Chips
        items={periods}
        index={period}
        select={(n) => {
          P(n);
          go(0);
        }}
      />
      {empty ? (
        <T soft>
          {t("Save, rate or mark a film watched to start your recap.")}
        </T>
      ) : (
        <>
          <View style={[row, { gap: 4 }]}>
            {pages.map((_, j) => (
              <View
                key={j}
                style={{ flex: 1, height: 4, backgroundColor: c.raised }}
              >
                <Animated.View
                  layout={low ? undefined : LinearTransition.duration(100)}
                  style={{
                    height: 4,
                    width: `${j < i || i === last ? 100 : j === i ? (low ? 100 : (tick / 55) * 100) : 0}%`,
                    backgroundColor: c.accent,
                  }}
                />
              </View>
            ))}
          </View>
          <GestureDetector gesture={swipe}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Tap left or right. Hold to pause.")}
              onPressIn={() => H(true)}
              onLongPress={() => H(true)}
              onPressOut={() => H(false)}
              onPress={(e) =>
                go(i + (e.nativeEvent.locationX < (width - 32) / 2 ? -1 : 1))
              }
            >
              <Animated.View
                pointerEvents="none"
                key={i}
                entering={low ? undefined : FadeInRight.duration(260)}
                style={{ gap: 18, minHeight: 330 }}
              >
                {i === 6 ? (
                  <View style={row}>
                    {r.favorites.slice(0, 6).map((m) => (
                      <Art
                        key={m.id}
                        src={m.poster_path}
                        width={Math.min(140, (width - 60) / 3)}
                      />
                    ))}
                  </View>
                ) : (
                  <Art
                    src={top?.backdrop_path || top?.poster_path}
                    height={i === last ? 154 : 245}
                    wide
                  />
                )}
                <T color={c.alt} heavy>
                  {pages[i][0]}
                </T>
                <T size={i === last ? 22 : 32}>{pages[i][1]}</T>
              </Animated.View>
            </Pressable>
          </GestureDetector>
          <View style={row}>
            <B
              bare
              icon="arrow-back"
              label={t("Back")}
              disabled={i === 0}
              on={() => go(i - 1)}
            />
            <B
              label={i === last ? t("Replay") : t("Continue")}
              on={() => go(i === last ? 0 : i + 1)}
            />
            <B
              active
              label={t("Share")}
              on={() => Share.share({ message: summary })}
            />
          </View>
        </>
      )}
    </>
  );
}
