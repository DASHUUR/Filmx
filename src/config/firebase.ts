import { Platform } from "react-native";
import { getDatabase, connectDatabaseEmulator } from "firebase/database";
import { initializeApp, getApp, getApps } from "firebase/app";

import {
  connectAuthEmulator,
  initializeAuth,
  getAuth,
  getReactNativePersistence,
} from "firebase/auth";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

// Firebase App

const firebaseConfig = {
  databaseURL:
    "https://filmx-adac8-default-rtdb.asia-southeast1.firebasedatabase.app",
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: "filmx-adac8.firebaseapp.com",
  projectId: "filmx-adac8",
  storageBucket: "filmx-adac8.firebasestorage.app",
  messagingSenderId: "570546844135",
  appId: "1:570546844135:web:7ae6825acb6f32dcfd8d42",
  measurementId: "G-KWZDCJNGP2",
};
const local = __DEV__ && process.env.EXPO_PUBLIC_FILMX_EMULATORS === "1";
const fresh = !getApps().length;
const app = fresh
  ? initializeApp(
      local
        ? {
            apiKey: "demo-key",
            projectId: "demo-filmx",
            databaseURL: "https://demo-filmx-default-rtdb.firebaseio.com",
          }
        : firebaseConfig,
    )
  : getApp();

// Firebase Authentication + Session Persistence
const auth = (() => {
  try {
    if (Platform.OS === "web") return getAuth(app);
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "auth/already-initialized") {
      return getAuth(app);
    }

    throw error;
  }
})();

// Cloud Firestore
const db = getFirestore(app);
const rtdb = getDatabase(app);

if (local && fresh) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectDatabaseEmulator(rtdb, "127.0.0.1", 9000);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
export { app, auth, db, rtdb };
