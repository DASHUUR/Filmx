import { useState, useEffect } from "react";
import { View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { router } from "expo-router";
import { getFunctions, httpsCallable } from "firebase/functions";
import { onValue, ref, onDisconnect, set, remove } from "firebase/database";
import storage from "@react-native-async-storage/async-storage";
import { app, auth, rtdb } from "../config/firebase";
import { useLibrary, save } from "../store/favoriteStore";
import {
  T,
  B,
  Page,
  Card,
  Field,
  State,
  Loading,
  row,
  useUI,
  toast,
  fail,
  confirm,
} from "../ui";
import { detail, useFeed } from "../catalog";
import { Item } from "../model";
import LocalMatch from "../components/LocalMatch";
type Session = {
  code: string;
  nonce: string;
  seat: "host" | "guest";
  seen: number[];
};
type Room = {
  nonce: string;
  expires: number;
  paired: boolean;
  ids: number[];
  matches?: Record<string, number>;
};
const enabled =
  process.env.EXPO_PUBLIC_MATCH_ENABLED === "true" && !auth.emulatorConfig;
export default function Match() {
  const [mode, Mode] = useState(0),
    uid = useLibrary((s) => s.uid),
    { t } = useUI();
  return (
    <Page title={t("Movie Match")}>
      {mode === 0 ? (
        <>
          <T size={30}>{t("One film for two")}</T>
          <T soft>
            {t("Vote privately, then see which movies you both picked.")}
          </T>
          <B
            active
            label={t("Play on this device")}
            icon="phone-portrait"
            on={() => Mode(1)}
          />
          <B label={t("Play online")} icon="globe-outline" on={() => Mode(2)} />
        </>
      ) : mode === 1 ? (
        <LocalMatch key={uid || "guest"} leave={() => Mode(0)} />
      ) : (
        <>
          <B label={t("Change mode")} on={() => Mode(0)} />
          {!enabled ? (
            <T soft>
              {t(
                "Rooms require the FilmX server. It is not enabled in this build.",
              )}
            </T>
          ) : !uid ? (
            <B label={t("Sign in")} on={() => router.push("/Login")} />
          ) : (
            <Lobby key={uid} uid={uid} />
          )}
        </>
      )}
    </Page>
  );
}
function Lobby({ uid }: { uid: string }) {
  const { t, low, c } = useUI(),
    key = "match:" + uid,
    feed = useFeed("/trending/movie/day");
  const [code, C] = useState(""),
    [session, S] = useState<Session>(),
    [room, R] = useState<Room>(),
    [online, O] = useState(false),
    [busy, Bs] = useState(false),
    [error, E] = useState(false),
    [saved, H] = useState<Session>();
  const number = session?.code,
    nonce = session?.nonce,
    seat = session?.seat;
  useEffect(() => {
    storage
      .getItem(key)
      .then((raw) => {
        if (raw) H(JSON.parse(raw));
      })
      .catch(fail);
  }, [key]);
  async function act(op: string, like?: boolean, id?: number) {
    if (busy || auth.currentUser?.uid !== uid) return;
    Bs(true);
    E(false);
    try {
      await auth.currentUser.getIdToken(true);
      const call = httpsCallable<Record<string, unknown>, Session>(
        getFunctions(app),
        "movieMatch",
      );
      const input = op === "resume" ? saved : session;
      const { data } = await call({
        op,
        code: input?.code ?? code,
        nonce: input?.nonce ?? null,
        ids: feed.movies.map((x) => x.id),
        like: like ?? false,
        id: id ?? 0,
      });
      if (auth.currentUser?.uid !== uid) return;
      if (op === "leave") {
        S(undefined);
        R(undefined);
        H(undefined);
        await storage.removeItem(key);
      } else {
        S(data);
        H(data);
        await storage.setItem(key, JSON.stringify(data));
      }
    } catch {
      E(true);
    } finally {
      Bs(false);
    }
  }
  useEffect(() => {
    if (!number || !seat) return;
    const root = "matchRooms/" + number + "/",
      p = ref(rtdb, root + "presence/" + seat),
      disc = onDisconnect(p);
    let alive = true;
    const bad = () => {
      if (alive) {
        R(undefined);
        S(undefined);
        E(true);
      }
    };
    const a = onValue(
      ref(rtdb, root + "view"),
      (snap) => {
        const v = snap.val();
        if (v?.nonce !== nonce) bad();
        else R(v);
      },
      bad,
    );
    const b = onValue(
      ref(rtdb, root + "presence"),
      (snap) => O(!!snap.child(seat === "host" ? "guest" : "host").val()),
      () => O(false),
    );
    const d = onValue(ref(rtdb, ".info/connected"), (snap) => {
      if (snap.val())
        disc
          .remove()
          .then(() => {
            if (alive) return set(p, true);
          })
          .catch(() => {});
      else O(false);
    });
    return () => {
      alive = false;
      a();
      b();
      d();
      void remove(p)
        .then(() => disc.cancel())
        .catch(() => {});
    };
  }, [number, seat, nonce]);
  useEffect(() => {
    if (!room) return;
    const timer = setTimeout(
      () => {
        R(undefined);
        S(undefined);
        E(true);
      },
      Math.max(0, room.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [room]);
  const id = room?.ids.find((n) => !session?.seen.includes(n)),
    matches = [...new Set(Object.values(room?.matches || {}))];
  return (
    <>
      {error && (
        <T color={c.error}>
          {t(
            "Check your connection, verified email and room code. Rooms expire after two hours.",
          )}
        </T>
      )}
      {!session ? (
        <>
          <T soft>
            {t(
              "Two verified accounts. Share the code privately. Either person can close the room.",
            )}
          </T>
          {saved && (
            <B
              label={t("Reconnect") + " · " + saved.code}
              disabled={busy}
              on={() => act("resume")}
            />
          )}
          {feed.error ? (
            <State retry={feed.retry} />
          ) : (
            <B
              active
              disabled={busy || feed.movies.length < 2}
              label={t("Create room")}
              on={() => act("create")}
            />
          )}
          <Field
            placeholder={t("Six-digit code")}
            value={code}
            maxLength={6}
            keyboardType="number-pad"
            onChangeText={C}
          />
          <B
            disabled={busy || !/^\d{6}$/.test(code)}
            label={t("Join")}
            on={() => act("join")}
          />
        </>
      ) : (
        <>
          <T size={32}>{number}</T>
          <T soft>
            {!room?.paired
              ? t("Waiting for partner")
              : online
                ? t("Partner online")
                : t("Partner offline")}
          </T>
          {!!matches.length && (
            <Animated.View
              key={`celebration:${matches.length}`}
              entering={low ? undefined : ZoomIn.springify()}
            >
              <T color={c.alt} size={26}>
                {t("It's a Match!")}
              </T>
            </Animated.View>
          )}
          {room?.paired &&
            (id ? (
              <>
                <Candidate key={`vote:${id}`} id={id} />
                <View style={row}>
                  <B
                    disabled={busy}
                    label={t("Skip")}
                    on={() => act("vote", false, id)}
                  />
                  <B
                    disabled={busy}
                    active
                    label={t("Like")}
                    on={() => act("vote", true, id)}
                  />
                </View>
              </>
            ) : (
              <T>{t("Voting complete")}</T>
            ))}
          {matches.map((n) => (
            <Candidate id={n} key={`match:${n}`} matched />
          ))}
          <B
            disabled={busy}
            label={t("End room")}
            on={() => confirm(t("End for both?"), () => act("leave"))}
          />
        </>
      )}
    </>
  );
}
function Candidate({ id, matched = false }: { id: number; matched?: boolean }) {
  const [m, M] = useState<Item>(),
    [error, E] = useState(false),
    [r, R] = useState(0),
    { mn, t } = useUI();
  useEffect(() => {
    const ctrl = new AbortController();
    detail(id, mn, ctrl.signal)
      .then((v) => {
        if (!ctrl.signal.aborted) M(v);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) E(true);
      });
    return () => ctrl.abort();
  }, [id, mn, r]);
  return error ? (
    <State
      retry={() => {
        E(false);
        R(r + 1);
      }}
    />
  ) : m ? (
    <>
      <Card m={m} list={matched} w={212} />
      {matched && (
        <B
          label={t("Add to watchlist")}
          on={async () => {
            await save("watchlist", m, true);
            toast(t("Saved"));
          }}
        />
      )}
    </>
  ) : (
    <Loading />
  );
}
