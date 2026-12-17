import { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import Icon from "@expo/vector-icons/Ionicons";
import { updateProfile } from "firebase/auth";
import { auth } from "../config/firebase";
import { useExtras, updateExtras } from "../store/extras";
import { useLibrary } from "../store/favoriteStore";
import { Page, T, Field, B, row, useUI, back, toast, State } from "../ui";
const icons = ["planet", "moon", "sparkles", "film", "rocket"] as const;
export function Avatar({ image, icon }: { image?: string; icon?: string }) {
  const { c } = useUI(),
    s = useExtras(),
    [bad, F] = useState("");
  const src = image ?? (auth.currentUser?.uid === s.uid ? s.photo : "");
  return (
    <View
      style={{
        height: 96,
        width: 96,
        borderRadius: 48,
        overflow: "hidden",
        backgroundColor: c.raised,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {src && bad !== src ? (
        <Image
          source={{ uri: src }}
          onError={() => F(src)}
          style={{ height: 96, width: 96 }}
        />
      ) : (
        <Icon
          size={48}
          color={c.alt}
          name={
            icons.find(
              (x) => "filmx://" + x === (icon ?? auth.currentUser?.photoURL),
            ) || "person"
          }
        />
      )}
    </View>
  );
}
export default function EditProfile() {
  const uid = useLibrary((s) => s.uid);
  return uid ? (
    <Editor key={uid} />
  ) : (
    <Page title="FilmX">
      <State />
    </Page>
  );
}
function Editor() {
  const { t } = useUI(),
    u = auth.currentUser,
    s = useExtras(),
    [name, N] = useState(u?.displayName || ""),
    [avatar, A] = useState(u?.photoURL || ""),
    [photo, P] = useState(s.photo),
    [busy, S] = useState(false);
  async function select() {
    const picker = await import("expo-image-picker");
    const res = await picker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.canceled) return;
    const a = res.assets?.[0];
    if (
      !a?.uri ||
      !a.width ||
      !a.height ||
      a.type !== "image" ||
      (a.fileSize || 0) > 10485760
    ) {
      toast(t("Choose an image under 10 MB"));
      return;
    }
    P(a.uri);
  }
  async function submit() {
    if (!u || u.uid !== s.uid) return;
    S(true);
    let stage = t("Could not copy this photo");
    try {
      let uri = photo;
      if (photo && photo !== s.photo) {
        const { File, Paths } = await import("expo-file-system");
        if (typeof File !== "function" || !Paths?.document) throw Error(stage);
        const file = new File(photo);
        if (!file.exists || file.size > 10485760) throw Error();
        const dest = new File(
          Paths.document,
          "filmx-" +
            encodeURIComponent(u.uid) +
            "-" +
            Date.now() +
            file.extension,
        );
        await file.copy(dest);
        uri = dest.uri;
      }
      stage = t("Could not save profile. Check your connection.");
      await updateProfile(u, {
        displayName: name.trim(),
        ...(avatar ? { photoURL: avatar } : {}),
      });
      stage = t("Local photo could not be saved");
      await updateExtras({ photo: uri }, u.uid);
      await u.getIdToken(true).catch(() => {});
      toast(t("Saved"));
      back();
    } catch {
      toast(stage);
    } finally {
      S(false);
    }
  }
  return (
    <Page title={t("Edit profile")}>
      <Avatar image={photo} icon={avatar} />
      <B
        label={t("Choose photo on this device")}
        icon="image-outline"
        on={select}
      />
      <View style={row}>
        {icons.map((x, i) => (
          <B
            key={x}
            bare
            icon={x}
            label={t("Avatar ") + (i + 1)}
            active={!photo && avatar === "filmx://" + x}
            on={() => {
              P("");
              A("filmx://" + x);
            }}
          />
        ))}
      </View>
      <T heavy>{t("Display name")}</T>
      <Field
        placeholder={t("Your name")}
        value={name}
        onChangeText={N}
        maxLength={60}
      />
      <B
        label={busy ? "…" : t("Save profile")}
        active
        disabled={busy || !name.trim() || !s.ready}
        on={submit}
      />
    </Page>
  );
}
