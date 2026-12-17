import { useState, useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useLibrary, bounded } from "../store/favoriteStore";
import { Comment } from "../types/comment";
import { relativeTime } from "../time";
import {
  subscribeToComments,
  watchLikes,
  Likes,
  like,
  addComment,
  updateComment,
  deleteComment,
} from "../services/api/commentApi";
import {
  T,
  B,
  Field,
  Sheet,
  row,
  confirm,
  useUI,
  State,
  Loading,
  toast,
} from "../ui";
export default function Comments({ movieId }: { movieId: number }) {
  const uid = useLibrary((s) => s.uid),
    { t, c, mn } = useUI(),
    [items, M] = useState<Comment[]>(),
    [likes, L] = useState<Likes>(),
    [error, E] = useState(false),
    [v, V] = useState(""),
    [edit, D] = useState<Comment>(),
    [reply, P] = useState<Comment>(),
    [open, O] = useState(false),
    [retry, R] = useState(0),
    [busy, S] = useState(false),
    [now, N] = useState(Date.now);
  useEffect(() => {
    if (!uid) return;
    const clock = setInterval(() => N(Date.now()), 60000),
      timeout = setTimeout(() => E(true), 15000);
    const stop = subscribeToComments(
      movieId,
      (comments) => {
        clearTimeout(timeout);
        M(comments);
        E(false);
      },
      () => E(true),
    );
    const off = watchLikes(movieId, L, () => L(undefined));
    return () => {
      stop();
      off();
      clearInterval(clock);
      clearTimeout(timeout);
    };
  }, [uid, movieId, retry]);
  function close() {
    D(undefined);
    P(undefined);
    V("");
    O(false);
  }
  return (
    <>
      <T size={22}>
        {t("Comments")} {items?.length}
      </T>
      {!uid ? (
        <B label={t("Sign in to discuss")} on={() => router.push("/Login")} />
      ) : error ? (
        <State
          retry={() => {
            E(false);
            R(retry + 1);
          }}
        />
      ) : !items ? (
        <Loading />
      ) : (
        <>
          <B
            icon="chatbubble-outline"
            label={t("Your thoughts")}
            on={() => O(true)}
          />
          {!items.length && <T soft>{t("Start the conversation")}</T>}
          {items.map((m) => {
            const parent = items.find((x) => x.id === m.replyTo),
              liked = !!likes?.[m.id]?.[uid];
            return (
              <View
                key={m.id}
                style={{
                  gap: 8,
                  borderTopWidth: 1,
                  borderColor: c.raised,
                  paddingTop: 16,
                }}
              >
                <View style={row}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: c.raised,
                    }}
                  >
                    <T color={c.alt} heavy>
                      {m.userName?.slice(0, 1).toUpperCase()}
                    </T>
                  </View>
                  <T heavy>{m.userName}</T>
                  <T size={12} soft>
                    {relativeTime(m.createdAt, mn, now)}{" "}
                    {m.editedAt ? t("Edited") : ""}
                  </T>
                </View>
                {m.replyTo && (
                  <T soft lines={2}>
                    ↳{" "}
                    {parent
                      ? parent.userName + " · " + parent.text
                      : t("Deleted comment")}
                  </T>
                )}
                <T>{m.text}</T>
                <View style={row}>
                  {likes && (
                    <B
                      label={
                        t("Like") +
                        " · " +
                        Object.keys(likes[m.id] || {}).length
                      }
                      active={liked}
                      icon={liked ? "heart" : "heart-outline"}
                      on={() => bounded(like(movieId, m.id, liked))}
                    />
                  )}
                  <B
                    label={t("Reply")}
                    icon="return-up-back"
                    bare
                    on={() => {
                      P(m);
                      O(true);
                    }}
                  />
                  <B
                    label={t("Copy")}
                    icon="copy-outline"
                    bare
                    on={async () => {
                      const clip = await import("expo-clipboard");
                      await clip.setStringAsync(m.text);
                      toast(t("Copied"));
                    }}
                  />
                  {m.userId === uid && (
                    <>
                      <B
                        label={t("Edit")}
                        icon="pencil"
                        bare
                        on={() => {
                          D(m);
                          V(m.text);
                          O(true);
                        }}
                      />
                      <B
                        icon="trash-outline"
                        bare
                        label={t("Delete")}
                        on={() =>
                          confirm(t("Delete comment?"), () =>
                            bounded(deleteComment(movieId, m.id)),
                          )
                        }
                      />
                    </>
                  )}
                </View>
              </View>
            );
          })}
          {open && (
            <Sheet close={close}>
              <T heavy>
                {edit ? t("Edit") : reply ? reply.userName : t("Your thoughts")}
              </T>
              <Field
                autoFocus
                multiline
                maxLength={500}
                placeholder={t("Your thoughts")}
                value={v}
                onChangeText={V}
              />
              <B
                active
                disabled={!v.trim() || busy}
                label={edit ? t("Update") : t("Post")}
                on={async () => {
                  S(true);
                  try {
                    await bounded(
                      edit
                        ? updateComment(movieId, edit.id, v)
                        : addComment(movieId, v, reply?.id),
                    );
                    close();
                  } finally {
                    S(false);
                  }
                }}
              />
            </Sheet>
          )}
        </>
      )}
    </>
  );
}
