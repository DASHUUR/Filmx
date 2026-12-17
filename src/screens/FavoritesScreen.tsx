import { useWatched } from "../components/Actions";
import { router } from "expo-router";
import { useState } from "react";
import { View, FlatList, useWindowDimensions } from "react-native";
import { useLibrary, folder, path, save, List } from "../store/favoriteStore";
import { Chips } from "../components/Feed";
import {
  Page,
  T,
  Card,
  B,
  State,
  LibraryStatus,
  Field,
  Art,
  toast,
  confirm,
  row,
  useUI,
} from "../ui";
export default function Library() {
  const { uid } = useLibrary();
  return <Content key={uid || "guest"} />;
}
function Content() {
  const { t } = useUI(),
    { data, folders, ready, failed } = useLibrary(),
    mark = useWatched(),
    [tab, A] = useState(0),
    [id, I] = useState(""),
    [name, N] = useState(""),
    [q, Q] = useState(""),
    [sort, S] = useState(0),
    [list, L] = useState(false);
  const { width } = useWindowDimensions(),
    cols = list ? 1 : Math.max(2, Math.floor(width / 150)),
    w = (width - 32 - 12 * (cols - 1)) / cols;
  const l: List =
    tab === 3
      ? path(id)
      : (["favorites", "watchlist", "watched"] as const)[tab];
  const items = (data[l] || [])
    .filter((m) => m.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) =>
      sort === 1
        ? a.title.localeCompare(b.title)
        : sort === 2
          ? b.vote_average - a.vote_average
          : (b.added || 0) - (a.added || 0),
    );
  if (!ready)
    return (
      <Page>
        <LibraryStatus />
      </Page>
    );
  return (
    <Page flat>
      <FlatList
        key={cols}
        numColumns={cols}
        data={items}
        contentContainerStyle={{ padding: 16, gap: 16 }}
        columnWrapperStyle={list ? undefined : { gap: 12 }}
        keyExtractor={(m) => String(m.id)}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {failed && <LibraryStatus />}
            <View style={[row, { justifyContent: "space-between" }]}>
              <T size={30}>{t("Library")}</T>
              <B
                icon="time-outline"
                label={t("Recently viewed")}
                on={() =>
                  router.push({
                    pathname: "/Browse",
                    params: { url: "history" },
                  })
                }
              />
            </View>
            <Chips
              wrap
              items={[
                t("Favorites"),
                t("Watchlist"),
                t("Watched"),
                t("Collections"),
              ]}
              index={tab}
              select={(i) => {
                A(i);
                I("");
                N("");
                Q("");
              }}
            />
            {tab === 3 && (
              <>
                {!!id && (
                  <B
                    label={t("All collections")}
                    on={() => {
                      I("");
                      N("");
                    }}
                  />
                )}
                <Field
                  placeholder={t("Collection name")}
                  maxLength={60}
                  value={name}
                  onChangeText={N}
                />
                <View style={row}>
                  <B
                    disabled={!name.trim()}
                    label={id ? t("Rename") : t("Create")}
                    on={async () => {
                      await folder(name, id || undefined);
                      if (!id) N("");
                    }}
                  />
                  {!!id && (
                    <B
                      label={t("Delete")}
                      on={() =>
                        confirm(t("Delete this collection?"), async () => {
                          await folder("", id);
                          I("");
                          N("");
                        })
                      }
                    />
                  )}
                </View>
                {!id &&
                  folders.map((f) => {
                    const a = data[path(f.id)] || [];
                    return (
                      <B
                        key={f.id}
                        label={f.name}
                        on={() => {
                          I(f.id);
                          N(f.name);
                        }}
                      >
                        <View style={row}>
                          <Art src={a[0]?.poster_path} width={60} />
                          <T heavy>
                            {f.name} · {a.length}
                          </T>
                        </View>
                      </B>
                    );
                  })}
              </>
            )}
            {(tab !== 3 || id) && (
              <>
                <Field
                  value={q}
                  onChangeText={Q}
                  placeholder={t("Search library")}
                />
                <Chips
                  items={[t("Recent"), t("Title"), t("Rating")]}
                  index={sort}
                  select={S}
                />
                <B
                  icon={list ? "grid" : "list"}
                  label={list ? t("Grid") : t("List")}
                  on={() => L(!list)}
                />
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          tab === 3 && !id && folders.length ? undefined : <State />
        }
        renderItem={({ item: m }) => (
          <View style={{ width: list ? "100%" : w, gap: 8 }}>
            <Card m={m} list={list} w={w} />
            <View style={row}>
              <B
                bare
                icon="trash-outline"
                label={t("Remove ") + m.title}
                on={async () => {
                  await save(l, m, false);
                  toast(t("Removed"), () => save(l, m, true, false, true));
                }}
              />
              {l !== "watched" && !data.watched.some((x) => x.id === m.id) && (
                <B
                  bare
                  icon="eye-outline"
                  label={t("Mark watched")}
                  on={() => mark(m)}
                />
              )}
            </View>
          </View>
        )}
      />
    </Page>
  );
}
