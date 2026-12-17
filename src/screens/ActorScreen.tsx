import { useState, useEffect } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Page, T, Art, Card, B, State, Loading, useUI, row } from "../ui";
import { request } from "../catalog";
import { Item, unique, movieRows } from "../model";
type Actor = {
  id: number;
  name: string;
  profile_path: string | null;
  biography: string;
  movie_credits: { cast: Item[]; crew: Item[] };
};
export function People({ q }: { q: string }) {
  const [items, set] = useState<Actor[]>(),
    [fail, E] = useState(false),
    [page, P] = useState(1),
    [more, N] = useState(false),
    [loading, setLoading] = useState(true),
    [retry, R] = useState(0),
    { t, mn } = useUI();
  useEffect(() => {
    const ctrl = new AbortController();
    request<{ results: Actor[]; total_pages: number }>(
      "/search/person",
      { query: q, page, language: mn ? "mn-MN" : "en-US" },
      ctrl.signal,
    )
      .then((d) => {
        if (!ctrl.signal.aborted) {
          const people = d.results.filter(
            (person) =>
              Number.isSafeInteger(person?.id) &&
              typeof person.name === "string",
          );
          set((old) =>
            unique(page === 1 ? people : [...(old || []), ...people]),
          );
          N(page < Math.min(d.total_pages, 500));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          E(true);
          setLoading(false);
        }
      });
    return () => ctrl.abort();
  }, [q, page, retry, mn]);
  const retryAction = (
    <State
      retry={() => {
        E(false);
        setLoading(true);
        R(retry + 1);
      }}
    />
  );
  if (!items) return fail ? retryAction : <Loading />;
  return !items.length ? (
    <T soft>{t("No people found. Try another spelling.")}</T>
  ) : (
    <>
      {items.map((a) => (
        <B
          label={a.name}
          key={a.id}
          on={() => router.push({ pathname: "/Actor", params: { id: a.id } })}
        >
          <View style={row}>
            <Art src={a.profile_path} width={64} height={64} round={32} />
            <T heavy>{a.name}</T>
          </View>
        </B>
      ))}
      {fail ? (
        retryAction
      ) : loading ? (
        <Loading />
      ) : (
        more && (
          <B
            label={t("Load more")}
            on={() => {
              N(false);
              setLoading(true);
              P(page + 1);
            }}
          />
        )
      )}
    </>
  );
}
export default function ActorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { t, mn } = useUI(),
    [a, A] = useState<Actor>(),
    [error, E] = useState(false),
    [r, R] = useState(0),
    [n, N] = useState(12),
    [expanded, X] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    async function run() {
      if (!/^\d+$/.test(id)) throw Error();
      const p = await request<Actor>(
        "/person/" + id,
        {
          append_to_response: "movie_credits",
          language: mn ? "mn-MN" : "en-US",
        },
        ctrl.signal,
      );
      if (p?.id !== Number(id) || typeof p.name !== "string")
        throw Error("Invalid person");
      if (!p.biography && mn)
        p.biography =
          (
            await request<Actor>(
              "/person/" + id,
              { language: "en-US" },
              ctrl.signal,
            ).catch(() => null)
          )?.biography || "";
      if (!ctrl.signal.aborted) A(p);
    }
    run().catch(() => {
      if (!ctrl.signal.aborted) E(true);
    });
    return () => ctrl.abort();
  }, [id, mn, r]);
  const movies = unique([
    ...movieRows(a?.movie_credits?.cast),
    ...movieRows(a?.movie_credits?.crew),
  ])
    .filter((m) => m.title)
    .sort((a, b) => (b.release_date || "").localeCompare(a.release_date || ""));
  return (
    <Page title={a?.name || t("Cast")}>
      {error ? (
        <State
          retry={() => {
            E(false);
            R(r + 1);
          }}
        />
      ) : !a ? (
        <Loading />
      ) : (
        <>
          <Art src={a.profile_path} width={158} />
          <T size={30}>{a.name}</T>
          <T lines={expanded ? undefined : 6}>
            {a.biography || t("Biography unavailable")}
          </T>
          {!!a.biography && (
            <B
              label={expanded ? t("Less") : t("Read more")}
              on={() => X(!expanded)}
            />
          )}
          <T size={22}>
            {t("Filmography")} · {movies.length}
          </T>
          {movies.slice(0, n).map((m) => (
            <Card key={m.id} m={m} list />
          ))}
          {movies.length > n && (
            <B label={t("Load more")} on={() => N(n + 12)} />
          )}
        </>
      )}
    </Page>
  );
}
