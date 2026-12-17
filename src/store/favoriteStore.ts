import storage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import {
  collection,
  doc,
  getDocsFromServer as getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";
import {
  Item,
  movieDocument,
  movieRows,
  merge,
  ownerKey,
  savedEntry,
  savedRows,
  unique,
} from "../model";
export const lists = [
  "favorites",
  "watchlist",
  "watched",
  "ratings",
  "history",
] as const;
export type List = (typeof lists)[number] | `collections/${string}/movies`;
type Folder = { id: string; name: string };
type State = {
  uid: string | null;
  ready: boolean;
  failed: boolean;
  data: Record<string, Item[]>;
  folders: Folder[];
  recent: string[];
  busy: boolean;
  cached: boolean;
  denied: boolean;
  unavailable: string[];
};
const blank = {
  uid: null,
  ready: false,
  failed: false,
  data: {},
  folders: [],
  recent: [],
  busy: false,
  cached: false,
  denied: false,
  unavailable: [],
};
export const useLibrary = create<State>(() => blank);
const get = useLibrary.getState,
  set = useLibrary.setState;
const key = (uid: string | null) =>
  uid === "guest" ? ownerKey(uid, "searches") : "recent:" + (uid || "guest");
const path = (id: string): List => ("collections/" + id + "/movies") as List;
export { path };
async function local<T>(k: string): Promise<T[]> {
  const v = JSON.parse((await storage.getItem(k)) ?? "[]");
  if (!Array.isArray(v)) throw Error();
  return v;
}
async function readRecentSearches(uid: string | null) {
  return [...new Set(await local<string>(key(uid)))];
}
// main recorded detail visits in a device-wide list. Never attribute those
// visits to an account or turn them into completed movies and tickets.
async function migrateGuestHistory(current: Item[]) {
  const legacy = "@filmx/watch-history";
  const marker = legacy + ":imported-v1";
  if (await storage.getItem(marker)) return current;
  const raw = await storage.getItem(legacy);
  if (!raw) return current;
  let entries: unknown;
  try {
    entries = JSON.parse(raw);
  } catch {
    return current;
  }
  if (!Array.isArray(entries)) return current;
  const imported: Item[] = [];
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry?.watchedAt) || entry.watchedAt <= 0)
      continue;
    const [movie] = movieRows([entry.movie]);
    if (movie)
      imported.push(movieDocument({ ...movie, added: entry.watchedAt }, false));
  }
  if (!imported.length) return current;
  const combined = savedRows([...current, ...imported]);
  await storage.setItem("history", JSON.stringify(combined));
  await storage.setItem(marker, "1");
  return combined;
}
let generation = 0;
let writes = Promise.resolve();
function report(operation: string, error: unknown) {
  const code = (error as { code?: unknown })?.code;
  if (__DEV__) {
    // Only emit SDK diagnostics, never payloads, paths, auth objects or stacks.
    const safeCode =
      typeof code === "string" && /^[a-z-]+$/.test(code)
        ? code
        : "library-error";
    const message = error instanceof Error ? error.message : "";
    const safeMessage = message
      .split(/[\r\n]/, 1)[0]
      .replace(
        /(?:https?:\/\/|projects\/|users\/|Bearer\s+|[\w.-]+@)\S+/gi,
        "[redacted]",
      )
      .replace(
        /(?:token|password|api[_-]?key|authorization|credential)\b.*/gi,
        "[redacted]",
      )
      .replace(/['"`][^'"`]*['"`]|[\w.-]{20,}/g, "[redacted]")
      .slice(0, 240);
    console.warn(
      "[FilmX library]",
      operation,
      safeCode,
      safeCode === "library-error" ? "Local operation failed" : safeMessage,
    );
  }
  return code === "permission-denied";
}
function enqueue<T>(operation: string, run: () => Promise<T>): Promise<T> {
  const token = generation;
  const job = writes.then(async () => {
    if (token !== generation) throw Error("session-changed");
    try {
      return await run();
    } catch (error) {
      if (report(operation, error) && generation === token)
        set({ denied: true, failed: true });
      throw error;
    }
  });
  // A failed action rolls back before the next one reads the current state.
  writes = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}
export async function bounded<T>(job: Promise<T>, ms = 12500) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      job,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("timeout")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
function snapshot() {
  const { uid, data, folders, ready, cached, failed } = get();
  if (uid && ready && !cached && !failed)
    void storage
      .setItem(ownerKey(uid, "snapshot"), JSON.stringify({ data, folders }))
      .catch(() => {});
}
async function restore(uid: string, token: number) {
  try {
    const raw = await storage.getItem(ownerKey(uid, "snapshot"));
    if (raw && token === generation) {
      const { data, folders }: Pick<State, "data" | "folders"> =
        JSON.parse(raw);
      for (const list of Object.keys(data)) data[list] = savedRows(data[list]);
      const recent = await readRecentSearches(uid);
      if (token === generation)
        set({
          data,
          folders: unique(folders),
          recent,
          ready: true,
          cached: true,
          failed: true,
        });
      return;
    }
  } catch {}
  if (token === generation) set({ failed: true });
}
async function cloud<T>(job: Promise<T>) {
  const token = generation;
  try {
    return await bounded(job);
  } catch (e) {
    if (e instanceof Error && e.message === "timeout" && token === generation) {
      set({ cached: true, failed: true });
      void job
        .catch(() => {})
        .finally(() => {
          if (token === generation) void load();
        });
    }
    throw e;
  }
}
export async function load(uid = auth.currentUser?.uid ?? null) {
  if (get().busy && get().uid === uid) return;
  const token = ++generation;
  writes = Promise.resolve();
  set({ ...blank, uid });
  try {
    let partial = false;
    let denied = false;
    const unavailable: string[] = [];
    let folders: Folder[] = [];
    try {
      folders = uid
        ? (
            await bounded(getDocs(collection(db, "users", uid, "collections")))
          ).docs.map((d) => ({ id: d.id, name: String(d.get("name")) }))
        : unique(await local<Folder>("collections"));
    } catch (e) {
      if (!uid) throw e;
      denied = report("read collections", e) || denied;
      unavailable.push("collections");
      partial = true;
    }
    const data: State["data"] = {};
    await Promise.all(
      [...lists, ...folders.map((x) => path(x.id))].map(async (l) => {
        try {
          data[l] = uid
            ? (
                await bounded(getDocs(collection(db, "users", uid, l)))
              ).docs.map((d) => d.data() as Item)
            : await local<Item>(l);
          data[l] = savedRows(data[l]);
          if (!uid && l === "history") {
            try {
              data[l] = await migrateGuestHistory(data[l]);
            } catch (error) {
              report("import guest history", error);
              partial = true;
            }
          }
        } catch (e) {
          if (!uid || l === "favorites" || l === "watchlist") throw e;
          denied =
            report(
              l.startsWith("collections/")
                ? "read collection movies"
                : "read " + l,
              e,
            ) || denied;
          unavailable.push(l);
          partial = true;
          data[l] = [];
        }
      }),
    );
    const recent = await readRecentSearches(uid);
    if (token === generation) {
      set({
        folders,
        data,
        recent,
        ready: true,
        failed: partial,
        denied,
        unavailable,
      });
      snapshot();
    }
  } catch (error) {
    if (report("load library", error) && token === generation)
      set({ denied: true });
    if (uid) await restore(uid, token);
    else if (token === generation) set({ failed: true });
  }
}
function check() {
  const s = get();
  if (s.uid !== (auth.currentUser?.uid ?? null)) throw Error("session-changed");
  if (s.cached) throw Error("offline");
  if (!s.ready) throw Error("library-not-ready");
  return s;
}
export async function searches(q?: string, remove = false) {
  const { uid, recent } = get(),
    token = generation;
  const next = q
    ? [...(remove ? [] : [q]), ...recent.filter((x) => x !== q)].slice(0, 10)
    : [];
  await storage.setItem(key(uid), JSON.stringify(next));
  if (token === generation) set({ recent: next });
}
export async function save(
  l: List,
  m: Item,
  include?: boolean,
  onlyNew = false,
  restoreEntry = false,
) {
  return enqueue(
    l.startsWith("collections/") ? "save collection movie" : "save " + l,
    () => writeMovie(l, m, include, onlyNew, restoreEntry),
  );
}
async function writeMovie(
  l: List,
  m: Item,
  include: boolean | undefined,
  onlyNew: boolean,
  restoreEntry: boolean,
) {
  const { uid, data } = check(),
    token = generation;
  if (
    l.startsWith("collections/") &&
    !get().folders.some((x) => path(x.id) === l)
  )
    throw Error();
  const old = data[l] || [],
    has = old.some((x) => x.id === m.id);
  const add = include ?? !has;
  if (onlyNew && has) return;
  const item = movieDocument(
      savedEntry(
        m,
        l,
        old.find((x) => x.id === m.id),
        onlyNew || restoreEntry,
      ),
      add && l === "ratings",
    ),
    next = old.filter((x) => x.id !== m.id);
  if (add) next.unshift(item);
  set({ data: { ...data, [l]: next }, busy: true });
  try {
    if (uid) {
      const ref = doc(db, "users", uid, l, String(m.id));
      if (onlyNew)
        await cloud(
          runTransaction(db, async (tx) => {
            const existing = await tx.get(ref);
            if (!existing.exists()) tx.set(ref, item);
            return existing.data() as Item | undefined;
          }),
        ).then((existing) => {
          if (existing && generation === token)
            set({ data: { ...data, [l]: [existing, ...next.slice(1)] } });
        });
      else if (add) await cloud(setDoc(ref, item));
      else await cloud(deleteDoc(ref));
    } else await storage.setItem(l, JSON.stringify(next));
    if (token !== generation) throw Error();
  } catch (e) {
    if (token === generation) set({ data });
    throw e;
  } finally {
    if (token === generation) {
      set({ busy: false });
      snapshot();
    }
  }
}
export async function importGuest() {
  const { uid, failed } = check();
  const token = generation;
  if (!uid || failed) throw Error();
  for (const l of lists) {
    const items = await local<Item>(l);
    if (token !== generation) throw Error();
    for (const movie of merge(items, get().data[l])) {
      if (uid !== get().uid) throw Error();
      await save(l, movie, true, true);
    }
  }
  if (token === generation) await load(uid);
}
export async function folder(name: string, id?: string) {
  return enqueue("collection", () => writeFolder(name, id));
}
async function writeFolder(name: string, id?: string) {
  const { uid, folders, data, unavailable } = check(),
    token = generation;
  if (
    unavailable.includes("collections") ||
    (id && unavailable.includes(path(id)))
  )
    throw Error("library-not-ready");
  const title = name.trim().slice(0, 60);
  if (!id && !title) throw Error();
  const fid = id ?? doc(collection(db, "users")).id;
  const next = folders.filter((x) => x.id !== fid);
  if (title) next.unshift({ id: fid, name: title });
  set({ busy: true });
  try {
    if (uid) {
      const ref = doc(db, "users", uid, "collections", fid);
      if (title) await cloud(setDoc(ref, { name: title }));
      else {
        const children = await bounded(getDocs(collection(ref, "movies")));
        for (let i = 0; i < children.docs.length; i += 400) {
          const batch = writeBatch(db);
          for (const child of children.docs.slice(i, i + 400))
            batch.delete(child.ref);
          await cloud(batch.commit());
        }
        await cloud(deleteDoc(ref));
      }
    } else {
      await storage.setItem("collections", JSON.stringify(next));
      if (!title) await storage.removeItem(path(fid));
    }
    if (token === generation)
      set({
        folders: next,
        data: { ...data, [path(fid)]: title ? data[path(fid)] || [] : [] },
      });
    return fid;
  } finally {
    if (token === generation) {
      set({ busy: false });
      snapshot();
    }
  }
}
export async function clearHistory() {
  return enqueue("clear history", removeHistory);
}
async function removeHistory() {
  const { uid, data } = check(),
    token = generation;
  set({ busy: true });
  try {
    if (uid) {
      for (let i = 0; i < data.history.length; i += 400) {
        const batch = writeBatch(db);
        for (const m of data.history.slice(i, i + 400))
          batch.delete(doc(db, "users", uid, "history", String(m.id)));
        await cloud(batch.commit());
      }
    } else await storage.removeItem("history");
    if (token === generation) set({ data: { ...data, history: [] } });
  } finally {
    if (token === generation) {
      set({ busy: false });
      snapshot();
    }
  }
}
