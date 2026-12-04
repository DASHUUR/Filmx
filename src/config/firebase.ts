
import { getApp } from "@react-native-firebase/app";
import { getAuth } from "@react-native-firebase/auth";
import { getFirestore } from "@react-native-firebase/firestore";
import { getDatabase } from "@react-native-firebase/database";

// Firebase Native App
const app = getApp();

// Firebase Authentication
const auth = getAuth(app);

// Cloud Firestore
const db = getFirestore(app);

// Realtime Database
const rtdb = getDatabase(
  app,
  "https://filmx-adac8-default-rtdb.asia-southeast1.firebasedatabase.app"
);

export { app, auth, db, rtdb };
