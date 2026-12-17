import { View } from "react-native";
import Animated, { StretchInX } from "react-native-reanimated";
import { useLibrary } from "../store/favoriteStore";
import { dna } from "../model";
import { Page, T, Card, Rail, useUI, LibraryStatus } from "../ui";
export default function DNA() {
  const { t, c, genre, low } = useUI(),
    { ready, data: d } = useLibrary();
  if (!ready)
    return (
      <Page title="FilmX">
        <LibraryStatus />
      </Page>
    );
  const a = dna(d.favorites, d.watched, d.ratings);
  return (
    <Page title={t("Movie DNA")}>
      {!a.genres.length ? (
        <T>
          {t("Save a favorite or mark a movie watched to reveal your taste.")}
        </T>
      ) : (
        <>
          <T size={30}>
            {genre(a.genres[0].id)} {t("enthusiast")}
          </T>
          <T soft>
            {t(
              "Each favorite or watched title counts once. A 4–5 star rating adds one extra vote for its genres.",
            )}
          </T>
          {a.genres.map((g) => (
            <View key={g.id} style={{ gap: 8 }}>
              <T>
                {genre(g.id)} · {g.p}%
              </T>
              <View style={{ backgroundColor: c.raised, borderRadius: 6 }}>
                <Animated.View
                  entering={low ? undefined : StretchInX.duration(400)}
                  style={{
                    width: `${g.p}%`,
                    backgroundColor: c.alt,
                    height: 10,
                    borderRadius: 6,
                  }}
                />
              </View>
            </View>
          ))}
        </>
      )}
      <T size={22}>
        {t("Watched")} · {d.watched.length}
      </T>
      <T>
        {t("Known duration")} · {a.minutes} {t("min")}
      </T>
      <T>
        {t("Average rating")} · {a.average?.toFixed(1) ?? "—"}
      </T>
      <T>
        {t("Most watched decade")} · {a.decade ?? "—"}
      </T>
      {a.watched.slice(0, 3).map((g) => (
        <T key={g.id}>
          {genre(g.id)} · {g.n}
        </T>
      ))}
      <T heavy>{t("Recently marked watched")}</T>
      <Rail>
        {d.watched.slice(0, 12).map((m) => (
          <Card key={m.id} m={m} />
        ))}
      </Rail>
    </Page>
  );
}
