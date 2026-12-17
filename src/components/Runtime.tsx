import { useEffect, useState } from "react";
import storage from "@react-native-async-storage/async-storage";
import { router, usePathname } from "expo-router";
import { useExtras, updateExtras } from "../store/extras";
import { useLibrary } from "../store/favoriteStore";
import { milestones } from "../model";
import { useUI, toast, fail } from "../ui";
import { requireOptionalNativeModule } from "expo";
let prompted = false;
export function Runtime() {
  const { t } = useUI(),
    path = usePathname(),
    { ready, uid, unlocked } = useExtras(),
    s = useLibrary(),
    [offline, O] = useState(false);
  useEffect(() => {
    if (!ready || prompted || path !== "/") return;
    let active = true;
    storage
      .getItem("filmx:intro")
      .then((done) => {
        if (active && !done && !prompted) {
          prompted = true;
          router.push("/Taste");
        }
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [ready, path]);
  useEffect(() => {
    if (!ready || s.uid !== uid || !s.ready || s.busy || s.failed) return;
    const earned = milestones(s.data, s.folders.length).flatMap(
      ({ count, goal }, i) =>
        count >= goal && !unlocked.includes(i) ? [i] : [],
    );
    if (!earned.length) return;
    const timer = setTimeout(() => {
      updateExtras({ unlocked: [...unlocked, ...earned] }, uid)
        .then(() => {
          if (useLibrary.getState().uid === uid)
            toast(t("Achievement unlocked"));
        })
        .catch(fail);
    }, 400);
    return () => clearTimeout(timer);
  }, [s, uid, unlocked, ready, t]);
  useEffect(() => {
    if (!requireOptionalNativeModule("ExpoNetwork")) return;
    let active = true,
      off: (() => void) | undefined;
    import("expo-network")
      .then(async (net) => {
        if (!active) return;
        const update = (state: import("expo-network").NetworkState) => {
          if (active)
            O(
              state.isConnected === false ||
                state.isInternetReachable === false,
            );
        };
        const sub = net.addNetworkStateListener(update);
        off = () => sub.remove();
        update(await net.getNetworkStateAsync());
      })
      .catch(() => {});
    return () => {
      active = false;
      off?.();
    };
  }, []);
  const label = t("Offline · saved films available");
  useEffect(() => {
    if (offline) toast(label);
  }, [offline, label]);
  return null;
}
