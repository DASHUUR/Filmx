import { useState, useEffect } from "react";
import { View, BackHandler } from "react-native";
import storage from "@react-native-async-storage/async-storage";
import Animated, { FadeInRight } from "react-native-reanimated";
import { useExtras, updateExtras } from "../store/extras";
import { useLibrary } from "../store/favoriteStore";
import {
  T,
  B,
  Brand,
  Page,
  Art,
  Rail,
  State,
  Loading,
  row,
  back,
  useUI,
  Card,
} from "../ui";
import { genres, recommend } from "../model";
import { base, useFeed } from "../catalog";
export default function Taste() {
  const { uid, ready } = useExtras();
  return ready ? (
    <Steps key={uid || "guest"} />
  ) : (
    <Page title="FilmX">
      <State retry={back} />
    </Page>
  );
}
function Steps() {
  const { c, t, low, genre } = useUI(),
    prefs = useExtras(),
    [step, S] = useState(0),
    [choices, G] = useState(prefs.genres),
    [picks, M] = useState(prefs.picks),
    data = useLibrary((s) => s.data);
  const feed = useFeed("/discover/movie", { ...base, genre: choices[0] || 0 }),
    pool = recommend(
      feed.movies,
      data.favorites || [],
      data.watched || [],
      data.ratings || [],
      choices,
      picks,
    );
  async function finish(save: boolean) {
    if (save) await updateExtras({ genres: choices, picks }, prefs.uid);
    await storage.setItem("filmx:intro", "done");
    back();
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === 0) return false;
      S(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step]);
  return (
    <Page>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Brand />
        <B label={t("Skip")} on={() => finish(false)} />
      </View>
      <View style={row}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: i <= step ? c.accent : c.raised,
            }}
          />
        ))}
      </View>
      <Animated.View
        key={step}
        entering={low ? undefined : FadeInRight.duration(250)}
        style={{ gap: 20 }}
      >
        <T size={30}>
          {
            [
              t("Find your next favorite"),
              t("Which genres do you love?"),
              t("Pick films you love"),
              t("Your first picks"),
            ][step]
          }
        </T>
        {step === 0 ? (
          <>
            <Art src={feed.movies[0]?.backdrop_path} height={270} wide />
            <T soft>
              {t("Explore films, collect tickets and choose together.")}
            </T>
          </>
        ) : step === 1 ? (
          <View style={row}>
            {Object.keys(genres)
              .map(Number)
              .map((id) => (
                <B
                  key={id}
                  label={genre(id)}
                  active={choices.includes(id)}
                  on={() =>
                    G(
                      choices.includes(id)
                        ? choices.filter((x) => x !== id)
                        : [...choices, id],
                    )
                  }
                />
              ))}
          </View>
        ) : feed.error ? (
          <State retry={feed.retry} />
        ) : feed.busy ? (
          <Loading />
        ) : step === 2 ? (
          <Rail>
            {feed.movies.map((m) => {
              const selected = picks.some((x) => x.id === m.id);
              return (
                <View key={m.id} style={{ width: 142, gap: 8 }}>
                  <B
                    label={m.title}
                    on={() =>
                      M(
                        selected
                          ? picks.filter((x) => x.id !== m.id)
                          : [...picks, m],
                      )
                    }
                  >
                    <Art src={m.poster_path} />
                  </B>
                  <B
                    active={selected}
                    icon={selected ? "checkmark" : "add"}
                    label={m.title}
                    on={() =>
                      M(
                        selected
                          ? picks.filter((x) => x.id !== m.id)
                          : [...picks, m],
                      )
                    }
                  />
                </View>
              );
            })}
          </Rail>
        ) : pool.length ? (
          <Rail>
            {pool.slice(0, 8).map((m) => (
              <Card m={m} key={m.id} />
            ))}
          </Rail>
        ) : (
          <State />
        )}
      </Animated.View>
      <B
        active
        label={step === 3 ? t("Save preferences") : t("Continue")}
        on={() => (step === 3 ? finish(true) : S(step + 1))}
      />
      {step > 0 && <B label={t("Back")} on={() => S(step - 1)} />}
    </Page>
  );
}
