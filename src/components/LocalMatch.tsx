import { useState } from "react";
import { View, Keyboard } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import {
  B,
  T,
  Field,
  State,
  Loading,
  Card,
  Art,
  row,
  useUI,
  confirm,
} from "../ui";
import { base, useFeed } from "../catalog";
import { genres, Item, mutual } from "../model";
import { Collections } from "./Actions";
import { Chips } from "./Feed";
export default function LocalMatch({ leave }: { leave: () => void }) {
  const { t, genre, low, c } = useUI(),
    [a, A] = useState(""),
    [b, Bb] = useState(""),
    [g, G] = useState(0),
    [deck, D] = useState<Item[]>([]),
    [first, F] = useState<number[]>([]),
    [second, S] = useState<number[]>([]),
    [step, P] = useState(0),
    [i, I] = useState(0),
    [sheet, H] = useState(false);
  const keys = [0, ...Object.keys(genres).map(Number)],
    feed = useFeed("/discover/movie", { ...base, genre: g, rating: 5 });
  const m = deck[i],
    matches = mutual(deck, first, second);
  function reset() {
    F([]);
    S([]);
    D([]);
    I(0);
    P(0);
  }
  function vote(yes: boolean) {
    if (yes) (step === 1 ? F : S)((old) => [...old, m.id]);
    if (i + 1 < deck.length) I(i + 1);
    else {
      I(0);
      P(step + 1);
    }
  }
  if (step === 0)
    return (
      <>
        <T size={25}>{t("Who’s playing?")}</T>
        <Field
          placeholder={t("Player one")}
          value={a}
          onChangeText={A}
          maxLength={24}
        />
        <Field
          placeholder={t("Player two")}
          value={b}
          onChangeText={Bb}
          maxLength={24}
        />
        <Chips
          items={keys.map((k) => (k ? genre(k) : t("All")))}
          index={keys.indexOf(g)}
          select={(n) => G(keys[n])}
        />
        {feed.error ? (
          <State retry={feed.retry} />
        ) : feed.busy ? (
          <Loading />
        ) : !feed.movies.length ? (
          <State />
        ) : (
          <B
            active
            disabled={!a.trim() || !b.trim()}
            label={t("Start round")}
            on={() => {
              Keyboard.dismiss();
              const pool = [...feed.movies];
              for (let j = pool.length - 1; j > 0; j--) {
                const k = Math.floor(Math.random() * (j + 1));
                [pool[j], pool[k]] = [pool[k], pool[j]];
              }
              D(pool.slice(0, 6));
              P(1);
            }}
          />
        )}
        <B label={t("Change mode")} on={leave} />
      </>
    );
  if (step === 2)
    return (
      <>
        <T size={30}>
          {t("Pass the phone to")} · {b}
        </T>
        <T soft>{t("The first votes are hidden. Start when you’re ready.")}</T>
        <B active label={t("I’m ready")} on={() => P(3)} />
      </>
    );
  if (step === 4)
    return (
      <>
        <Animated.View entering={low ? undefined : ZoomIn.springify()}>
          <T size={30} color={c.alt}>
            {matches.length
              ? t("It's a Match!")
              : t("No shared picks this time")}
          </T>
        </Animated.View>
        {matches.map((x) => (
          <Card key={x.id} m={x} list />
        ))}
        {!!matches.length && (
          <B
            active
            label={t("Save matches to collection")}
            on={() => H(true)}
          />
        )}
        <B label={t("Play again")} on={reset} />
        {sheet && <Collections movies={matches} close={() => H(false)} />}
      </>
    );
  return (
    <>
      <T color={c.alt} heavy>
        {step === 1 ? a : b} · {i + 1} / {deck.length}
      </T>
      <Animated.View
        key={m.id}
        entering={low ? undefined : FadeIn.duration(180)}
        style={{ alignItems: "center", gap: 12 }}
      >
        <Art src={m.poster_path} width={194} />
        <T size={22}>{m.title}</T>
        <T soft lines={3}>
          {m.overview || m.release_date}
        </T>
      </Animated.View>
      <View style={row}>
        <B icon="close" label={t("Skip")} on={() => vote(false)} />
        <B icon="heart" active label={t("Like")} on={() => vote(true)} />
      </View>
      <B
        label={t("End round")}
        on={() => confirm(t("Discard this round?"), reset)}
      />
    </>
  );
}
