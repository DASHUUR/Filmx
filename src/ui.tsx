import { translations, Label } from "./i18n";
import React, { useState, useEffect, ReactNode } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  TextInputProps,
  ScrollView,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
  StyleProp,
  ViewStyle,
  ActivityIndicator,
  TouchableWithoutFeedback,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Icon from "@expo/vector-icons/Ionicons";
import Animated, {
  FadeInDown,
  ZoomIn,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withRepeat,
  withSpring,
  useReducedMotion,
  cancelAnimation,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { create } from "zustand";
import storage from "@react-native-async-storage/async-storage";
import { Item, genres, ratingText } from "./model";
import { useLibrary, load } from "./store/favoriteStore";
import { requireOptionalNativeModule } from "expo";
export async function feedback() {
  try {
    if (requireOptionalNativeModule("ExpoHaptics"))
      await (await import("expo-haptics")).selectionAsync();
  } catch {}
}
export const design = {
  space: [4, 8, 12, 16, 24, 32, 48],
  radius: [12, 20, 28],
  elevation: 3,
  motion: [120, 260, 400],
  font: "System",
  touch: 48,
  maxWidth: 820,
};
const dark = {
  bg: "#09090F",
  sub: "#101018",
  card: "#15151F",
  raised: "#20202D",
  accent: "#FF365E",
  alt: "#9B87FF",
  text: "#F5F5FA",
  soft: "#A1A1B5",
  muted: "#85859B",
  ok: "#36D399",
  gold: "#FFB547",
  error: "#FF5267",
};
const light = {
  ...dark,
  bg: "#F7F7FC",
  sub: "#EFEFF6",
  card: "#FFFFFF",
  raised: "#E5E5F0",
  text: "#15151F",
  soft: "#494960",
  muted: "#595970",
  alt: "#6042BF",
  accent: "#BA1742",
  gold: "#895300",
  ok: "#087553",
};
type Pref = {
  mn: boolean;
  theme: "system" | "dark" | "light";
  reduce: boolean;
};
export const usePrefs = create<Pref>(() => ({
  mn: false,
  theme: "dark",
  reduce: false,
}));
export async function configure(change?: Partial<Pref>) {
  if (!change) {
    const raw = await storage.getItem("filmx:settings");
    if (raw) usePrefs.setState(JSON.parse(raw));
    return;
  }
  usePrefs.setState(change);
  await storage.setItem("filmx:settings", JSON.stringify(usePrefs.getState()));
}
export function useUI() {
  const { mn, theme, reduce } = usePrefs(),
    system = useColorScheme(),
    os = useReducedMotion();
  const t = (en: Label) => (mn ? translations[en] : en);
  return {
    c: (theme === "system" ? system : theme) === "light" ? light : dark,
    t,
    mn,
    low: reduce || os,
    genre: (id: number) => genres[id]?.[mn ? 1 : 0] || t("Other"),
  };
}
type Notice = { msg: string; undo?: () => Promise<void> };
export const useNotice = create<Notice>(() => ({ msg: "" }));
export function toast(msg: string, undo?: () => Promise<void>) {
  useNotice.setState({ msg, undo });
}
export function fail(error?: unknown) {
  const mn = usePrefs.getState().mn;
  const code = (error as { code?: string })?.code;
  if (code === "permission-denied") {
    toast(
      mn
        ? "Хадгалах эрхгүй байна. Firestore-ийн дүрмийг шалгана уу."
        : "Save denied. Check Firestore permissions.",
    );
    return;
  }
  if (
    code === "unauthenticated" ||
    (error instanceof Error && error.message === "session-changed")
  ) {
    toast(
      mn
        ? "Бүртгэл өөрчлөгдсөн байна. Дахин нэвтэрнэ үү."
        : "Session changed. Please sign in again.",
    );
    return;
  }
  if (error instanceof Error && error.message === "library-not-ready") {
    toast(
      mn
        ? "Киноны санг дахин ачаална уу."
        : "Reload your library and try again.",
    );
    return;
  }
  if (
    code === "unavailable" ||
    code === "deadline-exceeded" ||
    (error instanceof Error && ["offline", "timeout"].includes(error.message))
  ) {
    toast(
      mn
        ? "Синк хийгдсэн эсэх тодорхойгүй. Холболтоо шалгаад сангаа шинэчилнэ үү."
        : "Sync unconfirmed. Reconnect and refresh your library.",
    );
    return;
  }
  toast(
    usePrefs.getState().mn
      ? "Үйлдэл амжилтгүй. Дахин оролдоно уу."
      : "Could not complete. Please retry.",
  );
}
export function Toast() {
  const { msg, undo } = useNotice(),
    { c, t, low } = useUI();
  useEffect(() => {
    const id = setTimeout(() => toast(""), 4200);
    return () => clearTimeout(id);
  }, [msg, undo]);
  return msg ? (
    <Animated.View
      key={msg}
      pointerEvents={undo ? "auto" : "none"}
      entering={low ? undefined : FadeInDown.duration(220)}
      style={[
        row,
        {
          position: "absolute",
          bottom: 96,
          alignSelf: "center",
          maxWidth: "94%",
          backgroundColor: c.raised,
          padding: 12,
          borderRadius: 16,
        },
      ]}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={{ color: c.text, flexShrink: 1 }}
      >
        {msg}
      </Text>
      {undo && (
        <B
          label={t("Undo")}
          on={() => {
            toast("");
            return undo();
          }}
        />
      )}
    </Animated.View>
  ) : null;
}
export const row: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: 8,
  flexWrap: "wrap",
};
export const pad: ViewStyle = {
  padding: 16,
  gap: 16,
  width: "100%",
  maxWidth: 820,
  alignSelf: "center",
};
export function T({
  children,
  size = 16,
  soft = false,
  color,
  lines,
  heavy = false,
}: {
  children: ReactNode;
  size?: number;
  soft?: boolean;
  color?: string;
  lines?: number;
  heavy?: boolean;
}) {
  const { c } = useUI();
  return (
    <Text
      numberOfLines={lines}
      style={{
        fontFamily: Platform.OS === "ios" ? "System" : "sans-serif",
        color: color || (soft ? c.soft : c.text),
        fontSize: size,
        fontWeight: heavy || size >= 20 ? "800" : "500",
        letterSpacing: size >= 24 ? -0.7 : 0,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Brand() {
  const { c } = useUI();
  return (
    <T size={28}>
      Film
      <T size={28} color={c.accent}>
        X
      </T>
    </T>
  );
}
type Action = () => unknown;
type Button = {
  tile?: boolean;
  star?: boolean;
  label: string;
  on: Action;
  icon?: React.ComponentProps<typeof Icon>["name"];
  active?: boolean;
  bare?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};
export function B({
  tile,
  star,
  label,
  on,
  icon,
  active,
  bare,
  disabled,
  style,
  children,
}: Button) {
  const { c, low } = useUI(),
    scale = useSharedValue(1),
    s = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const ink = star
    ? active
      ? c.gold
      : c.soft
    : active
      ? c === dark
        ? "#09090F"
        : "white"
      : c.text;
  return (
    <Animated.View
      style={[
        {
          flexShrink: 1,
          borderRadius: 16,
          transitionDuration: low ? 0 : design.motion[1],
          backgroundColor: active && !star ? c.accent : "transparent",
        },
        style,
        s,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, selected: !!active }}
        disabled={disabled}
        onPressIn={() => {
          if (!low) scale.set(withTiming(0.95, { duration: design.motion[0] }));
        }}
        onPressOut={() => {
          if (!low) scale.set(withSpring(1, { damping: 14 }));
        }}
        onPress={() => {
          if (active && !low) void feedback();
          Promise.resolve().then(on).catch(fail);
        }}
        style={
          children
            ? undefined
            : {
                minHeight: design.touch,
                minWidth: design.touch,
                flexGrow: tile ? 1 : undefined,
                paddingHorizontal: bare || tile ? 8 : 16,
                paddingVertical: 10,
                borderRadius: 16,
                backgroundColor:
                  active && !star ? c.accent : bare ? "transparent" : c.raised,
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
                justifyContent: "center",
                opacity: disabled ? 0.55 : 1,
              }
        }
      >
        {children ?? (
          <>
            {icon && (
              <Animated.View
                key={icon + String(active)}
                entering={
                  active && !low ? ZoomIn.springify().damping(14) : undefined
                }
              >
                <Icon name={icon} color={ink} size={star ? 28 : 21} />
              </Animated.View>
            )}
            {!bare && (
              <T color={ink} heavy size={14}>
                {label}
              </T>
            )}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
export function Field(p: TextInputProps) {
  const { c, low } = useUI(),
    [focus, F] = useState(false);
  return (
    <Animated.View
      style={{
        borderRadius: 16,
        borderWidth: 1,
        borderColor: focus ? c.alt : c.raised,
        transitionDuration: low ? 0 : 240,
        backgroundColor: c.card,
        flexGrow: 1,
        minWidth: 100,
      }}
    >
      <TextInput
        accessibilityLabel={p.placeholder}
        placeholderTextColor={c.muted}
        autoCapitalize="none"
        onFocus={() => F(true)}
        onBlur={() => F(false)}
        {...p}
        style={{ color: c.text, fontSize: 16, padding: 14, minHeight: 50 }}
      />
    </Animated.View>
  );
}
export function Page({
  children,
  title,
  flat = false,
}: {
  children: ReactNode;
  title?: string;
  flat?: boolean;
}) {
  const { c, t } = useUI();
  return (
    <SafeAreaView
      edges={["top", "left", "right", ...(title ? ["bottom" as const] : [])]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {title && (
          <View style={row}>
            <B icon="arrow-back" label={t("Back")} bare on={back} />
            <T size={20}>{title}</T>
          </View>
        )}
        {flat ? (
          children
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={pad}
          >
            {children}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function back() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}
export function Sheet({
  children,
  close,
}: {
  children: ReactNode;
  close: Action;
}) {
  const { c, low, t } = useUI();
  return (
    <Modal
      transparent
      animationType={low ? "none" : "fade"}
      onRequestClose={() => {
        close();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "#0009",
        }}
      >
        <TouchableWithoutFeedback onPress={close}>
          <View style={{ flex: 1 }} />
        </TouchableWithoutFeedback>
        <Animated.View
          entering={low ? undefined : SlideInDown.duration(300)}
          style={{
            maxHeight: "85%",
            backgroundColor: c.bg,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingBottom: 32,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={pad}
          >
            {children}
            <B label={t("Done")} on={close} />
            <Toast />
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function confirm(title: string, action: Action) {
  const mn = usePrefs.getState().mn;
  Alert.alert(title, undefined, [
    { text: mn ? "Цуцлах" : "Cancel", style: "cancel" },
    {
      text: mn ? "Тийм" : "Confirm",
      style: "destructive",
      onPress: () => Promise.resolve().then(action).catch(fail),
    },
  ]);
}
export function State({ retry }: { retry?: Action }) {
  const { t, c } = useUI();
  return (
    <View style={{ alignItems: "center", padding: 24, gap: 12 }}>
      <Icon
        name={retry ? "cloud-offline-outline" : "film-outline"}
        color={c.muted}
        size={36}
      />
      <T soft>{retry ? t("Unable to load") : t("Nothing here yet")}</T>
      {retry && <B label={t("Retry")} on={retry} />}
    </View>
  );
}
export function Loading() {
  const { low, c } = useUI(),
    a = useSharedValue(-1),
    shimmer = useAnimatedStyle(() => ({
      transform: [{ translateX: a.value * 420 }],
    }));
  useEffect(() => {
    if (!low) a.set(withRepeat(withTiming(1, { duration: 1100 }), -1, false));
    return () => cancelAnimation(a);
  }, [a, low]);
  return (
    <Animated.View
      style={{
        height: 160,
        backgroundColor: c.raised,
        borderRadius: 16,
        overflow: "hidden",
        justifyContent: "center",
      }}
    >
      {!low && (
        <Animated.View style={[{ position: "absolute", inset: 0 }, shimmer]}>
          <LinearGradient
            colors={["transparent", c.muted + "33", "transparent"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
      <ActivityIndicator color={c.alt} />
    </Animated.View>
  );
}
export function LibraryStatus() {
  const { failed, cached, denied } = useLibrary(),
    { t, mn } = useUI();
  return denied ? (
    <>
      <T soft>
        {mn
          ? "Киноны сангийн зарим үйлдэлд Firestore зөвшөөрөл олгосонгүй."
          : "Firestore denied access to part of your library."}
      </T>
      <B label={t("Retry")} on={() => load()} />
    </>
  ) : cached ? (
    <>
      <T soft>{t("Offline copy. Reconnect to make changes.")}</T>
      <B label={t("Retry")} on={() => load()} />
    </>
  ) : failed ? (
    <State retry={() => load()} />
  ) : (
    <Loading />
  );
}
export const open = (m: Item) =>
  router.push({ pathname: "/MovieDetails", params: { id: String(m.id) } });
export function Art({
  src,
  wide = false,
  width = "100%",
  height,
  round = 16,
}: {
  src?: string | null;
  wide?: boolean;
  width?: number | "100%";
  height?: number;
  round?: number;
}) {
  const { c, low } = useUI(),
    [broken, mark] = useState("");
  return (
    <View
      style={{
        width,
        height,
        aspectRatio: height ? undefined : 2 / 3,
        borderRadius: round,
        backgroundColor: c.raised,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {src && src !== broken ? (
        <Image
          source={{
            uri:
              "https://image.tmdb.org/t/p/" + (wide ? "w1280" : "w342") + src,
          }}
          style={{ width: "100%", height: "100%" }}
          onError={() => mark(src)}
          cachePolicy="memory-disk"
          transition={low ? 0 : 240}
        />
      ) : (
        <Icon name="film-outline" size={28} color={c.muted} />
      )}
    </View>
  );
}
export const Card = React.memo(function Card({
  m,
  w = 132,
  list = false,
}: {
  m: Item;
  w?: number;
  list?: boolean;
}) {
  const { c } = useUI();
  return (
    <B label={m.title} on={() => open(m)} style={{ width: list ? "100%" : w }}>
      <View
        style={{
          gap: 8,
          flexDirection: list ? "row" : "column",
          alignItems: list ? "center" : undefined,
        }}
      >
        <Art src={m.poster_path} width={list ? 64 : w} />
        <View style={{ gap: 4, flexShrink: 1 }}>
          <T lines={2} heavy size={14}>
            {m.title}
          </T>
          <T color={c.gold} size={13}>
            {m.vote_average ? "★ " + ratingText(m.vote_average) : "—"}{" "}
            <T soft size={13}>
              {m.release_date?.slice(0, 4)}
            </T>
          </T>
        </View>
      </View>
    </B>
  );
});
export function Rail({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 12 }}
    >
      {children}
    </ScrollView>
  );
}
