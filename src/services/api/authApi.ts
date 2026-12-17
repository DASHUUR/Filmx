import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  reload,
  User,
  sendPasswordResetEmail,
} from "firebase/auth";

import { auth } from "../../config/firebase";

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

// Firebase хэрэглэгчийн мэдээллийг хөрвүүлэх
const mapUser = (user: User): AuthUser => {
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
  const response = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );

  const accessToken = await response.user.getIdToken();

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
  const response = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );

  await updateProfile(response.user, {
    displayName: `${firstName.trim()} ${lastName.trim()}`,
  });

  const user = mapUser(response.user);

  // Бүртгүүлсний дараа Login screen рүү шилжихэд
  // зориулж Firebase session-ийг хаана.
  await signOut(auth);

  return user;
};

// GET AUTH USER
export const getAuthUser = async (): Promise<AuthUser> => {
  await auth.authStateReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  await reload(user);

  return mapUser(user);
};

// GET TOKEN
export const getAuthToken = async (): Promise<string> => {
  await auth.authStateReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  const token = await user.getIdToken();

  return token;
};

// REFRESH TOKEN
export const refreshAuthToken = async (): Promise<{
  accessToken: string;
}> => {
  await auth.authStateReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  const accessToken = await user.getIdToken(true);

  return { accessToken };
};

// LOGOUT
export const logoutUser = async (): Promise<void> => {
  await signOut(auth);
};

export const resetPassword = async (email: string): Promise<void> => {
  const cleanEmail = email.trim();

  if (!cleanEmail) {
    throw new Error("Email is required.");
  }

  await sendPasswordResetEmail(auth, cleanEmail);
};
