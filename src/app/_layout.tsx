import { readExtras } from "../store/extras";
import { Runtime } from "../components/Runtime";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../config/firebase";
import { load } from "../store/favoriteStore";
import { Toast, Brand, configure, useUI, toast } from "../ui";
import Animated, { FadeIn } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
export const unstable_settings = { initialRouteName: "(tabs)" };
export default function Root() {
  const { c, low } = useUI(),
    [uid, U] = useState<string>();
  useEffect(() => {
    void configure().catch(() => {});
    return onAuthStateChanged(auth, (u) => {
      toast("");
      void readExtras(u?.uid ?? null);
      void load(u?.uid ?? null);
      U(u?.uid || "");
    });
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.bg === "#09090F" ? "light" : "dark"} />
      {uid === undefined ? (
        <Animated.View
          entering={low ? undefined : FadeIn.duration(260)}
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <Brand />
        </Animated.View>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            animation: low ? "none" : "default",
            contentStyle: { backgroundColor: c.bg },
          }}
        />
      )}
      {uid !== undefined && <Runtime key={uid} />}
      <Toast />
    </GestureHandlerRootView>
  );
}
