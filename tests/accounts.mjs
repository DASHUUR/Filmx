import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
  sendEmailVerification,
  applyActionCode,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";
import {
  connectDatabaseEmulator,
  getDatabase,
  ref,
  set,
  remove,
  update,
  serverTimestamp,
} from "firebase/database";
const projectId = "demo-filmx",
  app = initializeApp({
    apiKey: "demo-key",
    projectId,
    databaseURL: "https://demo-filmx-default-rtdb.firebaseio.com",
  });
const auth = getAuth(app),
  db = getFirestore(app),
  rt = getDatabase(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectDatabaseEmulator(rt, "127.0.0.1", 9000);
const email = randomUUID() + "@example.com",
  password = randomUUID();
const codes = async (type) => {
  const res = await fetch(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-filmx/oobCodes",
  );
  return (await res.json()).oobCodes.find(
    (x) => x.email === email && x.requestType === type,
  )?.oobCode;
};
async function run() {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: "Demo" });
  await sendEmailVerification(user);
  await applyActionCode(auth, await codes("VERIFY_EMAIL"));
  await user.reload();
  assert.equal(user.emailVerified, true);
  await user.getIdToken(true);
  const saved = doc(db, "users", user.uid, "collections", "a");
  await setDoc(saved, { name: "Cinema" });
  const movie = {
    id: 1,
    title: "A",
    overview: "",
    poster_path: null,
    backdrop_path: null,
    genre_ids: [28],
    release_date: "",
    runtime: 102,
    vote_average: 8,
    added: Date.now(),
  };
  await setDoc(doc(saved, "movies", "1"), movie);
  const entry = ref(rt, "comments/2/" + randomUUID());
  await set(entry, {
    userName: "Demo",
    userId: user.uid,
    createdAt: serverTimestamp(),
    text: "First",
  });
  await update(entry, { text: "Updated", editedAt: serverTimestamp() });
  await signOut(auth);
  await sendPasswordResetEmail(auth, email);
  const replacement = randomUUID();
  await confirmPasswordReset(auth, await codes("PASSWORD_RESET"), replacement);
  await createUserWithEmailAndPassword(
    auth,
    randomUUID() + "@example.com",
    randomUUID(),
  );
  await assert.rejects(getDoc(saved), /permission/i);
  await assert.rejects(remove(entry), /permission/i);
  await signOut(auth);
  await signInWithEmailAndPassword(auth, email, replacement);
  assert.equal(auth.currentUser.uid, user.uid);
  assert.equal((await getDoc(saved)).get("name"), "Cinema");
  await remove(entry);
  await signOut(auth);
  console.log(
    "Account, verification, reset, login, collection isolation and comment CRUD passed",
  );
}
try {
  await run();
} catch (e) {
  console.error(e.code || e.name);
  process.exitCode = 1;
} finally {
  await deleteApp(app);
}
process.exit(process.exitCode || 0);
