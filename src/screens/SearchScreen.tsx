import { useState, useEffect } from "react";
import { People } from "./ActorScreen";
import { Chips, Grid, Options } from "../components/Feed";
import { Keyboard, View } from "react-native";
import { base, useFeed } from "../catalog";
import { useLibrary, searches } from "../store/favoriteStore";
import {
  Page,
  T,
  B,
  Sheet,
  Field,
  Rail,
  row,
  fail,
  useUI,
  confirm,
} from "../ui";
export default function Search() {
  const uid = useLibrary((s) => s.uid);
  return <SearchBody key={uid || "guest"} />;
}
function SearchBody() {
  const { t, mn } = useUI(),
    [q, Q] = useState(""),
    [term, D] = useState(""),
    [f, F] = useState(base),
    [mode, Mode] = useState(0),
    [draft, Draft] = useState(base),
    [sheet, S] = useState(false),
    recent = useLibrary((s) => s.recent);
  useEffect(() => {
    const id = setTimeout(() => D(q.trim()), 400);
    return () => clearTimeout(id);
  }, [q]);
  const feed = useFeed("/discover/movie", f, mode ? "" : term),
    popular = useFeed("/trending/movie/day");
  const n = Object.keys(base).filter(
    (k) => f[k as keyof typeof base] !== base[k as keyof typeof base],
  ).length;
  const header = (
    <View style={{ gap: 12 }}>
      <T size={30}>{t("Search")}</T>
      <Chips items={[t("Movies"), t("People")]} index={mode} select={Mode} />
      <Field
        placeholder={
          mode ? t("Search actors or directors") : t("Search movies")
        }
        value={q}
        onChangeText={Q}
        returnKeyType="search"
        onEndEditing={() => {
          if (!mode && q.trim() && !recent.includes(q.trim()))
            searches(q.trim()).catch(fail);
        }}
      />
      <View style={row}>
        {!mode && (
          <B
            icon="options"
            label={t("Filters") + (n ? " · " + n : "")}
            active={!!n}
            on={() => {
              Keyboard.dismiss();
              Draft(f);
              S(true);
            }}
          />
        )}
        {!!q && <B label={t("Clear")} on={() => Q("")} />}
      </View>
      {!q && !mode && !n && (
        <>
          {!!recent.length && (
            <>
              <View style={row}>
                <T heavy>{t("Recent ")}</T>
                <B
                  label={t("Clear all")}
                  on={() => confirm(t("Clear searches?"), () => searches())}
                />
              </View>
              <Rail>
                {recent.map((x) => (
                  <View style={row} key={x}>
                    <B label={x} on={() => Q(x)} />
                    <B
                      bare
                      icon="close"
                      label={t("Remove  ") + x}
                      on={() => searches(x, true)}
                    />
                  </View>
                ))}
              </Rail>
            </>
          )}
          <T heavy>{t("Trending titles")}</T>
          <Rail>
            {popular.movies.slice(0, 8).map((m) => (
              <B label={m.title} key={m.id} on={() => Q(m.title)} />
            ))}
          </Rail>
        </>
      )}
    </View>
  );
  return (
    <Page flat={!mode}>
      {mode ? (
        <>
          {header}
          {!term && (
            <T soft>{t("Enter a name to see biographies and film credits.")}</T>
          )}
          {!!term && <People key={JSON.stringify([mn, term])} q={term} />}
        </>
      ) : (
        <Grid feed={feed} header={header} />
      )}
      {sheet && (
        <Sheet
          close={() => {
            if (!draft.year || draft.year.length === 4) F(draft);
            S(false);
          }}
        >
          <Options f={draft} set={Draft} />
          {!!draft.year && draft.year.length !== 4 && (
            <T>{t("Enter a four-digit year or clear it")}</T>
          )}
        </Sheet>
      )}
    </Page>
  );
}
