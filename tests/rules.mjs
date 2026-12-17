import { initializeApp, deleteApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  getFirestore,
  doc,
  setDoc,
  getDoc,
} from "firebase/firestore";
import {
  connectDatabaseEmulator,
  getDatabase,
  ref,
  set,
  remove,
  serverTimestamp,
} from "firebase/database";
import assert from "node:assert/strict";
const projectId = "demo-filmx";
const apps = [];
function user(uid) {
  const app = initializeApp(
    {
      projectId,
      databaseURL: "https://demo-filmx-default-rtdb.firebaseio.com",
    },
    uid,
  );
  apps.push(app);
  const f = getFirestore(app),
    d = getDatabase(app),
    mockUserToken = { sub: uid, user_id: uid, name: uid };
  connectFirestoreEmulator(f, "127.0.0.1", 8080, { mockUserToken });
  connectDatabaseEmulator(d, "127.0.0.1", 9000, { mockUserToken });
  return { f, d };
}
const a = user("alice"),
  b = user("bob");
const movie = {
  id: 1,
  title: "A",
  overview: "",
  release_date: "",
  poster_path: null,
  backdrop_path: null,
  genre_ids: [28],
  runtime: 95,
  vote_average: 8,
  added: 1,
};
try {
  const p = "users/alice/favorites/1";
  await setDoc(doc(a.f, p), movie);
  await assert.rejects(getDoc(doc(b.f, p)), /permission/i);
  await assert.rejects(setDoc(doc(b.f, p), movie), /permission/i);
  await assert.rejects(
    setDoc(doc(a.f, p), { ...movie, extra: 1 }),
    /permission/i,
  );
  await setDoc(doc(a.f, "users/alice/ratings/1"), { ...movie, score: 4 });
  for (const score of [0, 6, 1.5, "5"]) {
    await assert.rejects(
      setDoc(doc(a.f, "users/alice/ratings/1"), { ...movie, score }),
      { code: "permission-denied" },
    );
  }
  await assert.rejects(
    setDoc(doc(a.f, "users/alice/watched/1"), { ...movie, score: 4 }),
    { code: "permission-denied" },
  );
  await assert.rejects(setDoc(doc(a.f, "users/alice/watched/2"), movie), {
    code: "permission-denied",
  });
  const path = "comments/1/comment",
    c = {
      userId: "alice",
      userName: "alice",
      text: "Great",
      createdAt: serverTimestamp(),
    };
  await set(ref(a.d, path), c);
  await assert.rejects(remove(ref(b.d, path)), /permission/i);
  await assert.rejects(set(ref(b.d, path + "2"), c), /permission/i);
  await assert.rejects(
    set(ref(b.d, "matchRooms/123456/view"), true),
    /permission/i,
  );
  const reply = { ...c, userId: "bob", userName: "bob", replyTo: "comment" };
  await set(ref(b.d, "comments/1/reply"), reply);
  await assert.rejects(
    set(ref(b.d, "comments/1/fake"), { ...reply, replyTo: "missing" }),
    /permission/i,
  );
  const like = "commentLikes/1/comment/bob";
  await set(ref(b.d, like), true);
  await assert.rejects(set(ref(b.d, like), true), /permission/i);
  await assert.rejects(remove(ref(a.d, like)), /permission/i);
  await remove(ref(b.d, like));
  const { update } = await import("firebase/database");
  await assert.rejects(
    update(ref(b.d, path), { text: "bad", editedAt: serverTimestamp() }),
    /permission/i,
  );
  await update(ref(a.d, path), {
    text: "updated",
    editedAt: serverTimestamp(),
  });
  await assert.rejects(
    update(ref(a.d, path), { replyTo: "reply", editedAt: serverTimestamp() }),
    /permission/i,
  );
  await remove(ref(a.d, path));
  console.log(
    "Owner isolation, field validation, comment authorship and room writes passed",
  );
} finally {
  await Promise.all(apps.map((a) => deleteApp(a)));
}
