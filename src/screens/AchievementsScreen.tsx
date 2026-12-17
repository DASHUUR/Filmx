import { View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useLibrary } from "../store/favoriteStore";
import { useExtras } from "../store/extras";
import { milestones } from "../model";
import { T, B, Page, LibraryStatus, useUI, row } from "../ui";
import { useState } from "react";
export default function Achievements() {
  const { t, c, low } = useUI(),
    s = useLibrary(),
    unlocked = useExtras((e) => e.unlocked),
    [active, A] = useState(-1);
  const names = [
    t("First step"),
    t("Movie lover"),
    t("Cinema enthusiast"),
    t("Cinema master"),
    t("Critic"),
    t("Explorer"),
    t("Collector"),
    t("Curator"),
  ];
  const goals = [
    t("Watched"),
    t("Watched"),
    t("Watched"),
    t("Watched"),
    t("My rating"),
    t("Different genres watched"),
    t("Collections"),
    t("Favorites"),
  ];
  return (
    <Page title={t("Achievements")}>
      {!s.ready ? (
        <LibraryStatus />
      ) : (
        milestones(s.data, s.folders.length).map(({ goal, count }, i) => {
          const done = count >= goal || unlocked.includes(i);
          return (
            <View key={i} style={{ gap: 10 }}>
              <View style={row}>
                <B
                  label={names[i]}
                  icon={done ? "ribbon" : "lock-closed-outline"}
                  active={done}
                  on={() => A(active === i ? -1 : i)}
                />
                <T soft>
                  {count} / {goal}
                </T>
              </View>
              <View style={{ backgroundColor: c.raised, borderRadius: 4 }}>
                <View
                  style={{
                    width: `${Math.min(100, (count / goal) * 100)}%`,
                    height: 5,
                    borderRadius: 4,
                    backgroundColor: done ? c.ok : c.alt,
                  }}
                />
              </View>
              {active === i && (
                <Animated.View
                  entering={low ? undefined : FadeInDown.duration(220)}
                >
                  <T>
                    {goals[i]} · {goal} · {done ? t("Unlocked") : t("Locked")}
                  </T>
                </Animated.View>
              )}
            </View>
          );
        })
      )}
    </Page>
  );
}
