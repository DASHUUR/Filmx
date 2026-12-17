import { useEffect, useState } from "react";
import { Linking } from "react-native";
import storage from "@react-native-async-storage/async-storage";
import { useLibrary } from "./store/favoriteStore";
import { router } from "expo-router";
import { tmdbClient } from "./services/api/apiClient";
import { Item, movieRows, unique } from "./model";
import { MovieResponse } from "./types/movie";
import { useUI } from "./ui";
export type Details = Item & {
  offline?: boolean;
  production_countries?: { name: string }[];
  spoken_languages?: { english_name: string; name: string }[];
  original_title: string;
  vote_count: number;
  credits: {
    crew: { job: string; name: string }[];
    cast: { id: number; name: string; profile_path: string }[];
  };
  videos: {
    results: { site: string; key: string; type: string; official: boolean }[];
  };
};
type Query = Record<string, string | number>;
const pending = new Map<
  string,
  { p: Promise<unknown>; ctrl: AbortController; count: number }
>();
export function request<T>(
  url: string,
  params: Query,
  signal: AbortSignal,
): Promise<T> {
  if (signal.aborted) return Promise.reject(Error());
  const k = JSON.stringify([url, params]);
  let task = pending.get(k);
  if (!task) {
    const ctrl = new AbortController();
    const p = tmdbClient
      .get<T>(url, { params, signal: ctrl.signal })
      .then((r) => r.data)
      .finally(() => {
        if (pending.get(k)?.ctrl === ctrl) pending.delete(k);
      });
    task = { p, ctrl, count: 0 };
    pending.set(k, task);
  }
  task.count++;
  const release = () => {
    if (task && --task.count === 0) {
      if (pending.get(k) === task) pending.delete(k);
      task.ctrl.abort();
    }
  };
  signal.addEventListener("abort", release, { once: true });
  return (task.p as Promise<T>).finally(() =>
    signal.removeEventListener("abort", release),
  );
}
function normalizeDetails(d: Details, id: number): Details {
  if (d?.id !== id || typeof d.title !== "string")
    throw Error("Invalid movie response");
  const crew = d.credits?.crew,
    cast = d.credits?.cast,
    videos = d.videos?.results;
  return {
    ...d,
    release_date: typeof d.release_date === "string" ? d.release_date : "",
    overview: typeof d.overview === "string" ? d.overview : "",
    production_countries: Array.isArray(d.production_countries)
      ? d.production_countries.filter(Boolean)
      : [],
    spoken_languages: Array.isArray(d.spoken_languages)
      ? d.spoken_languages.filter(Boolean)
      : [],
    credits: {
      crew: Array.isArray(crew)
        ? crew.filter((p) => typeof p?.name === "string")
        : [],
      cast: Array.isArray(cast)
        ? cast.filter(
            (p) => Number.isSafeInteger(p?.id) && typeof p.name === "string",
          )
        : [],
    },
    videos: {
      results: Array.isArray(videos)
        ? videos.filter((v) => typeof v?.key === "string")
        : [],
    },
  };
}
export async function detail(id: number, mn: boolean, signal: AbortSignal) {
  const cache = "film:detail:" + mn + ":" + id;
  try {
    const d = normalizeDetails(
      await request<Details>(
        "/movie/" + id,
        {
          language: mn ? "mn-MN" : "en-US",
          append_to_response: "credits,videos",
          include_video_language: "en,mn,null",
        },
        signal,
      ),
      id,
    );
    if (mn && !d.overview) {
      const en = await request<Item>(
        "/movie/" + id,
        { language: "en-US" },
        signal,
      ).catch(() => null);
      if (en) d.overview = en.overview;
    }
    void storage.setItem(cache, JSON.stringify(d)).catch(() => {});
    return d;
  } catch (e) {
    if (signal.aborted) throw e;
    const raw = await storage.getItem(cache).catch(() => null);
    if (raw) {
      try {
        return { ...normalizeDetails(JSON.parse(raw), id), offline: true };
      } catch {
        // A damaged public cache must not block access to a saved library item.
      }
    }
    const saved = Object.values(useLibrary.getState().data)
      .flat()
      .find((m) => m.id === id);
    if (!saved) throw e;
    return normalizeDetails({ ...saved, offline: true } as Details, id);
  }
}
export async function trailer(d: Details) {
  const videos =
    d.videos?.results?.filter(
      (v) => v.site === "YouTube" && v.type === "Trailer",
    ) || [];
  const v = videos.find((x) => x.official) || videos[0];
  const url = v
    ? "https://www.youtube.com/watch?v=" + v.key
    : "https://www.youtube.com/results?search_query=" +
      encodeURIComponent(
        d.title + " " + d.release_date?.slice(0, 4) + " official trailer",
      );
  if (v && /^[A-Za-z0-9_-]{11}$/.test(v.key)) {
    router.push({
      pathname: "/Trailer",
      params: { video: v.key, title: d.title },
    });
    return;
  }
  if (v)
    try {
      await Linking.openURL("vnd.youtube://" + v.key);
      return;
    } catch {}
  await Linking.openURL(url);
}
export const base = {
  genre: 0,
  year: "",
  rating: 0,
  time: 0,
  sort: "popularity.desc",
};
export type Filters = typeof base;
export function useFeed(url: string, f = base, query = "") {
  const { mn } = useUI();
  const [movies, M] = useState<Item[]>([]),
    [error, E] = useState(false),
    [busy, B] = useState(true),
    [page, P] = useState(1),
    [more, N] = useState(false),
    [retry, R] = useState(0);
  const key = JSON.stringify({ url, f, query, mn });
  const [last, L] = useState(key);
  if (last !== key) {
    L(key);
    P(1);
    M([]);
    N(false);
    B(true);
    E(false);
  }
  useEffect(() => {
    if (last !== key) return;
    const { url, f, query, mn } = JSON.parse(key) as {
      url: string;
      f: Filters;
      query: string;
      mn: boolean;
    };
    const ctrl = new AbortController(),
      signal = ctrl.signal;
    async function run() {
      B(true);
      E(false);
      const params: Query = { page, language: mn ? "mn-MN" : "en-US" };
      if (query) {
        params.query = query;
        if (f.year.length === 4) params.primary_release_year = f.year;
      } else if (url === "/discover/movie") {
        params.sort_by = f.sort;
        if (f.genre) params.with_genres = f.genre;
        if (f.year.length === 4) params.primary_release_year = f.year;
        if (f.rating) params["vote_average.gte"] = f.rating;
        if (f.rating || f.sort === "vote_average.desc")
          params["vote_count.gte"] = 30;
        if (f.time) {
          params["with_runtime.lte"] = f.time - 1;
          params["with_runtime.gte"] = 1;
        }
      }
      const data = await request<MovieResponse>(
        query ? "/search/movie" : url,
        params,
        signal,
      );
      if (!Array.isArray(data?.results)) throw Error("Invalid movie page");
      let results = movieRows(data.results);
      if (query) {
        results = results.filter(
          (m) =>
            (!f.genre || m.genre_ids?.includes(f.genre)) &&
            (m.vote_average || 0) >= f.rating &&
            (!f.year ||
              f.year.length !== 4 ||
              m.release_date?.startsWith(f.year)),
        );
        if (f.time) {
          const found: Item[] = [];
          for (let i = 0; i < results.length; i += 4) {
            const batch = await Promise.all(
              results
                .slice(i, i + 4)
                .map((m) =>
                  request<Item>(
                    "/movie/" + m.id,
                    { language: mn ? "mn-MN" : "en-US" },
                    signal,
                  ).then((d) => ({ ...m, runtime: d.runtime })),
                ),
            );
            found.push(...batch.filter((m) => m.runtime && m.runtime < f.time));
          }
          results = found;
        }
      }
      if (signal.aborted) return;
      M((old) => {
        const next = unique([...(page === 1 ? [] : old), ...results]);
        if (query && f.sort === "vote_average.desc")
          next.sort((a, b) => b.vote_average - a.vote_average);
        if (query && f.sort === "primary_release_date.desc")
          next.sort((a, b) =>
            (b.release_date || "").localeCompare(a.release_date || ""),
          );
        return next;
      });
      N(page < Math.min(500, data.total_pages));
    }
    run()
      .catch(() => {
        if (!signal.aborted) E(true);
      })
      .finally(() => {
        if (!signal.aborted) B(false);
      });
    return () => ctrl.abort();
  }, [key, last, page, retry]);
  return {
    movies: last === key ? movies : [],
    busy: busy || last !== key,
    error,
    more,
    next: () => {
      if (!busy && more && !error) {
        B(true);
        P((p) => p + 1);
      }
    },
    retry: () => R((x) => x + 1),
  };
}
