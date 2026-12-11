
import React, { useEffect, useState } from "react";

import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import RootNavigator from "./src/navigation/RootNavigator";
import Loading from "./src/components/Loading";

import { useFavoriteStore } from "./src/store/favoriteStore";
import { useAuthStore } from "./src/store/authStore";
import { useWatchHistoryStore } from "./src/store/watchHistoryStore";

export default function App() {
  const [ready, setReady] = useState(false);

  const loadFavorites = useFavoriteStore(
    (state) => state.loadData
  );

  const loadUser = useAuthStore(
    (state) => state.loadUser
  );

  const loadHistory = useWatchHistoryStore(
    (state) => state.loadHistory
  );

  useEffect(() => {
    const initialize = async () => {
      try {
        console.log("========== APP INITIALIZATION ==========");

        // 1. Firebase Authentication session сэргээх
        await loadUser();

        console.log("AUTH INITIALIZATION COMPLETE");

        // 2. Favorites болон Watchlist татах
        await loadFavorites();

        await loadHistory();

        console.log(
          "MOVIE DATA LOADED:",
          useFavoriteStore.getState().hydrated
        );

        console.log("APP INITIALIZATION COMPLETE");

      } catch (error) {
        console.log("APP INITIALIZATION ERROR:", error);

      } finally {
        setReady(true);
      }
    };

    initialize();
  }, [loadFavorites, loadHistory, loadUser]);

  if (!ready) {
    return <Loading />;
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
