import { useState } from "react";
import { router } from "expo-router";
import { B, T, Field, Sheet, useUI, toast, confirm } from "../ui";
import { useLibrary, save, folder, path } from "../store/favoriteStore";
import { Item } from "../model";
import { detail } from "../catalog";
export function Collections({
  movies,
  close,
}: {
  movies: Item[];
  close: () => void;
}) {
  const { data, folders, busy, uid } = useLibrary(),
    [name, N] = useState(""),
    [working, W] = useState(false),
    { t } = useUI();
  async function apply(id: string) {
    W(true);
    try {
      for (const m of movies) {
        const state = useLibrary.getState();
        if (state.uid !== uid) throw Error();
        const already = state.data[path(id)]?.some((x) => x.id === m.id);
        if (!already || movies.length === 1) await save(path(id), m, !already);
      }
    } finally {
      W(false);
    }
  }
  return (
    <Sheet close={close}>
      <T size={22}>{t("Collection")}</T>
      {folders.map((f) => (
        <B
          key={f.id}
          disabled={working || busy}
          label={f.name}
          active={movies.every((m) =>
            data[path(f.id)]?.some((x) => x.id === m.id),
          )}
          on={() => apply(f.id)}
        />
      ))}
      <Field
        value={name}
        onChangeText={N}
        placeholder={t("Collection name")}
        maxLength={60}
      />
      <B
        active
        label={t("Create and add")}
        disabled={!name.trim() || working || busy}
        on={async () => {
          const id = await folder(name);
          N("");
          await apply(id);
        }}
      />
    </Sheet>
  );
}
export function useWatched() {
  const { t, mn } = useUI();
  return async (movie: Item) => {
    const { uid, data } = useLibrary.getState();
    if (data.watched?.some((x) => x.id === movie.id)) {
      confirm(t("Remove watched record and ticket?"), () => {
        if (useLibrary.getState().uid === uid)
          return save("watched", movie, false);
      });
      return;
    }
    const m = movie.runtime
      ? movie
      : await detail(movie.id, mn, new AbortController().signal).catch(
          () => movie,
        );
    if (uid !== useLibrary.getState().uid) return;
    await save("watched", m, true);
    if (data.watchlist?.some((x) => x.id === m.id))
      confirm(t("Also remove from watchlist?"), () => {
        if (useLibrary.getState().uid === uid)
          return save("watchlist", m, false);
      });
    toast(t("Ticket created"));
    router.push({ pathname: "/Tickets", params: { id: m.id } });
  };
}
