import type { Movie } from "./types/movie";
export type Item = Movie & { added?: number; score?: number };
export const ratingText = (value: unknown) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 10
    ? value.toFixed(1)
    : "—";
export function movieRows(rows: unknown): Item[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row) =>
      Number.isSafeInteger(row?.id) &&
      row.id > 0 &&
      typeof row.title === "string" &&
      row.title.trim(),
  );
}
export const genres: Record<number, [string, string]> = {
  28: ["Action", "Тулаант"],
  12: ["Adventure", "Адал явдал"],
  16: ["Animation", "Хүүхэлдэйн"],
  35: ["Comedy", "Инээдэм"],
  80: ["Crime", "Гэмт хэрэг"],
  99: ["Documentary", "Баримтат"],
  18: ["Drama", "Драм"],
  10751: ["Family", "Гэр бүл"],
  14: ["Fantasy", "Уран зөгнөл"],
  36: ["History", "Түүхэн"],
  27: ["Horror", "Аймшиг"],
  10402: ["Music", "Хөгжим"],
  9648: ["Mystery", "Тайлагдашгүй"],
  10749: ["Romance", "Хайр дурлал"],
  878: ["Science fiction", "Шинжлэх ухааны уран зөгнөл"],
  10770: ["TV movie", "Телевизийн кино"],
  53: ["Thriller", "Түгшүүрт"],
  10752: ["War", "Дайн"],
  37: ["Western", "Вестерн"],
};
export const ids = (m: Movie) =>
  Array.isArray(m.genre_ids)
    ? m.genre_ids.filter(Number.isSafeInteger)
    : Array.isArray(m.genres)
      ? m.genres.map((g) => g?.id).filter(Number.isSafeInteger)
      : [];
// React stringifies keys. Legacy "42" and TMDB 42 identify the same row.
export function unique<T extends { id: number | string }>(rows: readonly T[]) {
  return Array.from(new Map(rows.map((row) => [String(row.id), row])).values());
}
export function savedRows(rows: Item[]) {
  const latest = new Map<number, Item>();
  for (const row of rows) {
    const stamp: unknown = row?.added;
    const movie =
      stamp &&
      typeof stamp === "object" &&
      "seconds" in stamp &&
      typeof stamp.seconds === "number"
        ? {
            ...row,
            added:
              stamp.seconds * 1000 +
              ("nanoseconds" in stamp && typeof stamp.nanoseconds === "number"
                ? Math.floor(stamp.nanoseconds / 1e6)
                : 0),
          }
        : row;
    const id = Number(movie?.id);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const previous = latest.get(id);
    if (!previous || (movie.added ?? 0) > (previous.added ?? 0))
      latest.set(id, { ...movie, id });
  }
  return [...latest.values()].sort((a, b) => (b.added ?? 0) - (a.added ?? 0));
}
export function distribution(movies: Item[]) {
  const counts: Record<number, number> = {};
  for (const m of movies)
    for (const id of ids(m)) counts[id] = (counts[id] || 0) + 1;
  const sum = Object.values(counts).reduce((a, b) => a + b, 0);
  return Object.entries(counts)
    .map(([id, n]) => ({ id: +id, n, p: Math.round((100 * n) / sum) }))
    .sort((a, b) => b.n - a.n);
}
export function dna(f: Item[], w: Item[], r: Item[]) {
  const years = w
    .map((m) => Number(m.release_date?.slice(0, 4)))
    .filter((y) => y > 1800);
  const decades = years.map((y) => Math.floor(y / 10) * 10);
  return {
    genres: distribution([
      ...unique([...f, ...w]),
      ...r.filter((m) => (m.score ?? 0) >= 4),
    ]),
    watched: distribution(w),
    minutes: w.reduce((s, m) => s + (m.runtime || 0), 0),
    average: r.length
      ? r.reduce((s, m) => s + (m.score || 0), 0) / r.length
      : null,
    decade: decades.sort(
      (a, b) =>
        decades.filter((x) => x === b).length -
        decades.filter((x) => x === a).length,
    )[0],
  };
}
export function recommend(
  pool: Item[],
  f: Item[],
  w: Item[],
  r: Item[],
  seeds: number[] = [],
  picks: Item[] = [],
) {
  const pref = dna([...f, ...picks], w, r).genres;
  const avoid = new Set([...w, ...r, ...picks].map((m) => m.id));
  const disliked = distribution(r.filter((m) => m.score && m.score <= 2));
  const score = (m: Item) =>
    m.vote_average -
    (f.some((x) => x.id === m.id) ? 8 : 0) +
    ids(m).reduce(
      (s, id) =>
        s +
        (seeds.includes(id) ? 3 : 0) +
        ((pref.find((g) => g.id === id)?.p || 0) -
          (disliked.find((g) => g.id === id)?.p || 0)) /
          12,
      0,
    );
  return unique(pool)
    .filter((m) => !avoid.has(m.id))
    .sort((a, b) => score(b) - score(a));
}
export function merge(local: Item[], cloud: Item[]) {
  return local.filter((m) => !cloud.some((x) => x.id === m.id));
}

export function ownerKey(uid: string | null, label: string) {
  return (
    "filmx:v2:" +
    (uid ? "account:" + encodeURIComponent(uid) : "visitor") +
    ":" +
    label
  );
}
export function validDate(m: Item, now = Date.now()) {
  return m.added &&
    Number.isSafeInteger(m.added) &&
    m.added >= 946684800000 &&
    m.added <= now + 60000
    ? m.added
    : undefined;
}
export function ticketId(m: Item) {
  return (
    "FX-" +
    m.id.toString(36).toUpperCase() +
    "-" +
    (validDate(m)?.toString(36).toUpperCase() || "ARCHIVE")
  );
}
export function mutual(deck: Item[], first: number[], second: number[]) {
  return unique(deck).filter(
    (m) => first.includes(m.id) && second.includes(m.id),
  );
}
export function recap(
  d: Record<string, Item[]>,
  period: number,
  date = new Date(),
) {
  const inside = (m: Item) => {
    if (period === 2) return true;
    const v = validDate(m, date.getTime());
    if (!v) return false;
    const x = new Date(v);
    return (
      x.getFullYear() === date.getFullYear() &&
      (period === 1 || x.getMonth() === date.getMonth())
    );
  };
  const watched = (d.watched || []).filter(inside),
    favorites = (d.favorites || []).filter(inside),
    ratings = (d.ratings || [])
      .filter(inside)
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  return {
    ...dna(favorites, watched, ratings),
    watchedCount: watched.length,
    top: ratings[0],
    favorites,
  };
}
export function milestones(d: Record<string, Item[]>, folders: number) {
  const n = d.watched?.length || 0;
  return [
    n,
    n,
    n,
    n,
    d.ratings?.length || 0,
    distribution(d.watched || []).length,
    folders,
    d.favorites?.length || 0,
  ].map((count, i) => ({ count, goal: [1, 10, 25, 50, 10, 5, 3, 20][i] }));
}
export function savedEntry(
  m: Item,
  list: string,
  previous?: Item,
  restore = false,
  now = Date.now(),
) {
  const date =
    list === "history" && !restore
      ? now
      : (previous?.added ?? (restore ? (validDate(m, now) ?? 1) : now));
  return { ...m, added: date };
}

export function movieDocument(m: Item, rating: boolean): Item {
  if (
    !Number.isSafeInteger(m.id) ||
    m.id <= 0 ||
    typeof m.title !== "string" ||
    !m.title.trim()
  )
    throw Error("invalid-movie");
  if (
    rating &&
    (!Number.isInteger(m.score) || !m.score || m.score < 1 || m.score > 5)
  )
    throw Error("invalid-score");
  const image = (value: unknown) =>
    typeof value === "string" && value.length <= 200 ? value : null;
  return {
    id: m.id,
    title: m.title.slice(0, 300),
    poster_path: image(m.poster_path),
    backdrop_path: image(m.backdrop_path),
    overview: typeof m.overview === "string" ? m.overview.slice(0, 5000) : "",
    release_date:
      typeof m.release_date === "string" ? m.release_date.slice(0, 10) : "",
    vote_average:
      Number.isFinite(m.vote_average) &&
      m.vote_average >= 0 &&
      m.vote_average <= 10
        ? m.vote_average
        : 0,
    genre_ids: [...new Set(ids(m).filter((id) => genres[id]))],
    runtime:
      m.runtime &&
      Number.isSafeInteger(m.runtime) &&
      m.runtime > 0 &&
      m.runtime <= 100000
        ? m.runtime
        : 0,
    added:
      m.added && Number.isSafeInteger(m.added) && m.added > 0 ? m.added : 1,
    ...(rating ? { score: m.score! } : {}),
  };
}
