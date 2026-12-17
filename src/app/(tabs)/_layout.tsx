import { Tabs } from "expo-router";
import { useUI } from "../../ui";
import Icon from "@expo/vector-icons/Ionicons";
import Animated from "react-native-reanimated";
export default function TabsLayout() {
  const { c, t, low } = useUI();
  const tabs = [
    ["index", t("Home"), "home"],
    ["Search", t("Search "), "search"],
    ["Discover", t("Discover "), "compass"],
    ["Favorites", t("Library "), "albums"],
    ["Profile", t("Profile "), "person"],
  ] as const;
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: { backgroundColor: c.sub, borderTopColor: c.raised },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.soft,
      }}
    >
      {tabs.map(([name, title, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused, color }) => (
              <Animated.View
                style={{
                  transitionDuration: low ? 0 : 240,
                  transform: [{ scale: focused ? 1.12 : 1 }],
                }}
              >
                <Icon
                  name={focused ? icon : `${icon}-outline`}
                  color={typeof color === "string" ? color : c.soft}
                  size={name === "Discover" ? 28 : 22}
                />
              </Animated.View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
