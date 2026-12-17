import { useEffect, useState } from "react";
import { Linking, View, Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { requireOptionalNativeModule } from "expo";
import { WebView } from "react-native-webview";
import { B, T, Page, useUI, Loading, State } from "../ui";
const applicationId = requireOptionalNativeModule<{ applicationId?: string }>(
  "ExpoApplication",
)?.applicationId;
export default function Trailer() {
  const { video, title } = useLocalSearchParams<{
      video: string;
      title: string;
    }>(),
    { t } = useUI(),
    [state, S] = useState("loading"),
    [attempt, A] = useState(0);
  useEffect(() => {
    if (state !== "loading") return;
    const id = setTimeout(() => S("error"), 15000);
    return () => clearTimeout(id);
  }, [state]);
  if (!/^[\w-]{11}$/.test(video))
    return (
      <Page title="FilmX">
        <State />
      </Page>
    );
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,html,#player{margin:0;height:100%;width:100%;background:black}</style></head><body><div id="player"></div><script>function onYouTubeIframeAPIReady(){new YT.Player("player",{videoId:"${video}",playerVars:{playsinline:1,fs:1,controls:1},events:{onReady:function(){window.ReactNativeWebView.postMessage("ready")},onError:function(){window.ReactNativeWebView.postMessage("error")}}})}</script><script src="https://www.youtube.com/iframe_api"></script></body></html>`;
  return (
    <Page title={t("Trailer")}>
      <T size={23}>{title}</T>
      {Platform.OS !== "web" && applicationId && state !== "error" ? (
        <View style={{ width: "100%", aspectRatio: 1.6, minHeight: 205 }}>
          <WebView
            key={attempt}
            source={{ html, baseUrl: "https://" + applicationId + "/" }}
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            onMessage={(e) =>
              S(e.nativeEvent.data === "ready" ? "ready" : "error")
            }
            onError={() => S("error")}
            onHttpError={() => S("error")}
          />
          {state === "loading" && (
            <View
              pointerEvents="none"
              style={{ position: "absolute", inset: 0 }}
            >
              <Loading />
            </View>
          )}
        </View>
      ) : (
        <>
          <T soft>{t("This trailer may only play on YouTube.")}</T>
          {!!applicationId && (
            <B
              label={t("Retry")}
              on={() => {
                A(attempt + 1);
                S("loading");
              }}
            />
          )}
        </>
      )}
      <B
        active
        icon="logo-youtube"
        label={t("Open YouTube")}
        on={() => Linking.openURL("https://www.youtube.com/watch?v=" + video)}
      />
    </Page>
  );
}
