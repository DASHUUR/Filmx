
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  reload,
  sendPasswordResetEmail,
  onAuthStateChanged,
  getIdToken,
} from "@react-native-firebase/auth";

import { auth } from "../../config/firebase";

// Firebase Native User Type
type FirebaseUser = NonNullable<typeof auth.currentUser>;

export type AuthUser = {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  image?: string;
};

export type LoginResponse = AuthUser & {
  accessToken: string;
};

// Firebase Native Auth initialization хүлээх
let authReadyPromise: Promise<void> | null = null;

export const waitForAuthReady = (): Promise<void> => {
  if (!authReadyPromise) {
    authReadyPromise = new Promise<void>((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, () => {
        resolve();

        // Анхны session шалгалтын дараа listener хаах
        Promise.resolve().then(() => unsubscribe());
      });
    });
  }

  return authReadyPromise;
};

// Firebase хэрэглэгчийн мэдээллийг хөрвүүлэх
const mapUser = (user: FirebaseUser): AuthUser => {
  const names = (user.displayName || "").trim().split(/\s+/);

  return {
    id: user.uid,
    username: user.email?.split("@")[0] || "",
    email: user.email || "",
    firstName: names[0] || "",
    lastName: names.slice(1).join(" "),
    image: user.photoURL || undefined,
  };
};

// LOGIN
export const loginUser = async (
  email: string,
  password: string,
): Promise<LoginResponse> => {
  await waitForAuthReady();

  console.log("========== LOGIN REQUEST ==========");
  console.log("SDK: Firebase Native Authentication");
  console.log("ACTION: signInWithEmailAndPassword");
  console.log("EMAIL:", email.trim());
  console.log("PASSWORD: [HIDDEN]");

  const response = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );

  const accessToken = await getIdToken(response.user);

  console.log("========== LOGIN RESPONSE ==========");
  console.log("STATUS: SUCCESS");
  console.log("USER UID:", response.user.uid);
  console.log("EMAIL:", response.user.email);
  console.log("ID TOKEN RECEIVED:", Boolean(accessToken));

  return {
    ...mapUser(response.user),
    accessToken,
  };
};

// REGISTER
export const registerUser = async (
  firstName: string,
  lastName: string,
  email: string,
  password: string,
): Promise<AuthUser> => {
  await waitForAuthReady();

  console.log("========== REGISTER REQUEST ==========");
  console.log("SDK: Firebase Native Authentication");
  console.log("ACTION: createUserWithEmailAndPassword");
  console.log("EMAIL:", email.trim());
  console.log("PASSWORD: [HIDDEN]");

  const response = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );

  await updateProfile(response.user, {
    displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
  });

  await reload(response.user);

  const user = mapUser(auth.currentUser ?? response.user);

  console.log("========== REGISTER RESPONSE ==========");
  console.log("STATUS: SUCCESS");
  console.log("USER UID:", user.id);
  console.log("EMAIL:", user.email);

  // Бүртгүүлсний дараа Login screen рүү шилжихэд
  // зориулж Firebase session-ийг хаана.
  await signOut(auth);

  return user;
};

// GET AUTH USER
export const getAuthUser = async (): Promise<AuthUser> => {
  await waitForAuthReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  await reload(user);

  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("User is not logged in.");
  }

  console.log("========== AUTH USER ==========");
  console.log("USER UID:", currentUser.uid);
  console.log("EMAIL:", currentUser.email);
  console.log("STATUS: SUCCESS");

  return mapUser(currentUser);
};

// GET TOKEN
export const getAuthToken = async (): Promise<string> => {
  await waitForAuthReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  const token = await getIdToken(user);

  console.log("ID TOKEN AVAILABLE:", Boolean(token));

  return token;
};

// REFRESH TOKEN
export const refreshAuthToken = async (): Promise<{
  accessToken: string;
}> => {
  await waitForAuthReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  const accessToken = await getIdToken(user, true);

  console.log("========== TOKEN REFRESH ==========");
  console.log("TOKEN REFRESHED:", Boolean(accessToken));

  return { accessToken };
};

// LOGOUT
export const logoutUser = async (): Promise<void> => {
  await waitForAuthReady();
  await signOut(auth);

  console.log("========== LOGOUT ==========");
  console.log("STATUS: SUCCESS");
  console.log("CURRENT USER:", auth.currentUser);
};

// PASSWORD RESET
export const resetPassword = async (
  email: string,
): Promise<void> => {
  const cleanEmail = email.trim();

  if (!cleanEmail) {
    throw new Error("Email is required.");
  }

  await waitForAuthReady();

  console.log("========== PASSWORD RESET ==========");
  console.log("SDK: Firebase Native Authentication");
  console.log("ACTION: sendPasswordResetEmail");

  await sendPasswordResetEmail(auth, cleanEmail);

  console.log("STATUS: SUCCESS");
};
