import { useState, useEffect } from "react";
import { Share, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { B, T, Art, Page, row, Loading, State, useUI, toast } from "../ui";
import { base, detail, Details, trailer, useFeed } from "../catalog";
import { genres, ids, recommend, ratingText } from "../model";
import { useLibrary, save } from "../store/favoriteStore";
import { Chips } from "../components/Feed";
export default function Night() {
  const { t, genre } = useUI(),
    [company, C] = useState(0),
    [time, H] = useState(0),
    [mood, M] = useState(0),
    [g, G] = useState(0),
    [show, S] = useState(false);
  const who = [t("Solo"), t("Date"), t("Friends"), t("Family")],
    times = [0, 90, 120, 150],
    moods = [
      t("Happy"),
      t("Excited"),
      t("Romantic"),
      t("Curious"),
      t("Relaxed"),
    ],
    keys = [0, ...Object.keys(genres).map(Number)];
  return (
    <Page title={t("Movie Night")}>
      {show ? (
        <>
          <Invitation
            company={company}
            time={times[time]}
            mood={[35, 28, 10749, 9648, 16][mood]}
            g={g}
            title={who[company] + " · " + moods[mood]}
          />
          <B label={t("Change plans")} on={() => S(false)} />
        </>
      ) : (
        <>
          <T size={28}>{t("Who’s joining you?")}</T>
          <View style={row}>
            {who.map((x, i) => (
              <B
                key={`company:${i}`}
                label={x}
                active={i === company}
                on={() => C(i)}
              />
            ))}
          </View>
          <T heavy>{t("How much time do you have?")}</T>
          <Chips
            items={times.map((n) => (n ? "< " + n + t(" min") : t("Any")))}
            index={time}
            select={H}
          />
          <T heavy>{t("Mood")}</T>
          <Chips items={moods} index={mood} select={M} />
          <T heavy>{t("Genre")}</T>
          <Chips
            items={keys.map((x) => (x ? genre(x) : t("Any")))}
            index={keys.indexOf(g)}
            select={(i) => G(keys[i])}
          />
          <B
            active
            icon="moon"
            label={t("Make my invitation")}
            on={() => S(true)}
          />
        </>
      )}
    </Page>
  );
}
function Invitation({
  company,
  time,
  mood,
  g,
  title,
}: {
  company: number;
  time: number;
  mood: number;
  g: number;
  title: string;
}) {
  const { t, c, low, mn, genre } = useUI(),
    data = useLibrary((s) => s.data),
    feed = useFeed("/discover/movie", {
      ...base,
      time,
      genre: g || mood,
      rating: 6,
    }),
    [index, I] = useState(0),
    [m, M] = useState<Details>(),
    [error, E] = useState(false),
    [retry, R] = useState(0);
  const pool = recommend(
      feed.movies,
      data.favorites || [],
      data.watched || [],
      data.ratings || [],
      [mood, [18, 10749, 35, 10751][company]],
    ),
    id = pool[index]?.id;
  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    detail(id, mn, ctrl.signal)
      .then((x) => {
        if (!ctrl.signal.aborted) M(x);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) E(true);
      });
    return () => ctrl.abort();
  }, [id, mn, retry]);
  if (feed.error) return <State retry={feed.retry} />;
  if (error)
    return (
      <State
        retry={() => {
          E(false);
          R(retry + 1);
        }}
      />
    );
  if (!feed.busy && !id) return <State />;
  if (!m || m.id !== id) return <Loading />;
  const invite = [
    t("Movie Night"),
    title,
    m.title,
    ids(m).map(genre).join(" · "),
    m.runtime ? m.runtime + t(" min") : "",
    "★ " + ratingText(m.vote_average),
    "https://www.themoviedb.org/movie/" + id,
  ].join("\n");
  return (
    <Animated.View
      entering={low ? undefined : FadeInDown.duration(300)}
      style={{ gap: 16 }}
    >
      <T color={c.alt} heavy>
        {title}
      </T>
      <View style={{ alignSelf: "center" }}>
        <Art src={m.poster_path} width={194} />
      </View>
      <T size={27}>{m.title}</T>
      <T color={c.gold}>
        ★ {ratingText(m.vote_average)} ·{" "}
        {m.runtime ? m.runtime + t(" min") : "—"}
      </T>
      <T soft>
        {t("Selected by genre and time, ranked for your mood and group.")}{" "}
        {genre(g || mood)}
      </T>
      <B
        active
        label={t("Share invitation")}
        icon="share-outline"
        on={() => Share.share({ message: invite })}
      />
      <B label={t("Watch trailer")} on={() => trailer(m)} />
      <B
        label={t("Add to watchlist")}
        on={async () => {
          await save("watchlist", m, true);
          toast(t("Saved"));
        }}
      />
      {pool.length > 1 && (
        <B
          label={t("Choose another")}
          on={() => I((index + 1) % pool.length)}
        />
      )}
    </Animated.View>
  );
}
