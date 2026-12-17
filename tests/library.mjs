import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import * as zustand from "zustand";
import * as firestore from "firebase/firestore";
import * as model from "../src/model.ts";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signOut,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { randomUUID } from "node:crypto";

// Run the actual Zustand actions against a persistent test storage adapter.
const records = new Map();
let failKey;
const storage = {
  async getItem(key) {
    return records.get(key) ?? null;
  },
  async setItem(key, value) {
    if (key === failKey) throw Error("Storage write failed");
    records.set(key, value);
  },
  async removeItem(key) {
    records.delete(key);
  },
};
const app = initializeApp({ projectId: "demo-filmx", apiKey: "demo-key" });
const auth = getAuth(app),
  db = firestore.getFirestore(app);
firestore.connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
const code = ts.transpileModule(
  fs.readFileSync("src/store/favoriteStore.ts", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
async function start(database = db) {
  const exports = {};
  const config = { auth, db: database };
  const modules = {
    zustand,
    "firebase/firestore": firestore,
    "@react-native-async-storage/async-storage": {
      __esModule: true,
      default: storage,
    },
    "../config/firebase": config,
    "../model": model,
  };
  new Function("exports", "require", "__DEV__", code)(
    exports,
    (k) => modules[k],
    true,
  );
  await exports.load();
  exports.config = config;
  assert.equal(exports.useLibrary.getState().ready, true);
  return exports;
}
const movie = {
  id: 99,
  title: "Film",
  runtime: 112,
  genres: [{ id: 28 }, { id: 28 }, { id: 999999 }],
  poster_path: undefined,
  overview: null,
  release_date: "2024-02-29",
  vote_average: 7.6,
};
async function exercise() {
  const s = await start();
  const results = await Promise.allSettled([
    s.save("history", movie, true),
    s.save("watched", movie, true),
    s.save("ratings", { ...movie, score: 2 }, true),
    s.save("ratings", { ...movie, score: 5 }, true),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    Array(4).fill("fulfilled"),
  );
  await s.save("favorites", movie, true);
  await s.save("watchlist", movie, true);
  const id = await s.folder("Weekend");
  await s.save(s.path(id), movie, true);
  await s.folder("Friday", id);
  const ticket = model.ticketId(s.useLibrary.getState().data.watched[0]);
  const after = await start();
  const { data, folders } = after.useLibrary.getState();
  for (const key of [...s.lists, s.path(id)]) {
    assert.equal(data[key].length, 1);
    assert.equal(data[key][0].id, 99);
    assert.ok(Number.isSafeInteger(data[key][0].added));
    assert.equal("score" in data[key][0], key === "ratings");
  }
  assert.equal(data.ratings[0].score, 5);
  assert.deepEqual(data.watched[0].genre_ids, [28]);
  assert.equal(data.watched[0].poster_path, null);
  assert.equal(data.watched[0].overview, "");
  await assert.rejects(
    after.save("ratings", { ...movie, score: 6 }, true),
    /invalid-score/,
  );
  assert.equal(after.useLibrary.getState().data.ratings[0].score, 5);
  assert.equal(folders[0].name, "Friday");
  assert.equal(model.ticketId(data.watched[0]), ticket);
  const dna = model.dna(data.favorites, data.watched, data.ratings);
  assert.equal(dna.minutes, 112);
  assert.equal(dna.average, 5);
  assert.equal(model.milestones(data, folders.length)[0].count, 1);
  await after.save("ratings", movie, false);
  assert.equal((await start()).useLibrary.getState().data.ratings.length, 0);
}
try {
  const legacy = "@filmx/watch-history";
  const original = JSON.stringify([
    { movie, watchedAt: 1700000000000 },
    { movie: { ...movie, id: 100 }, watchedAt: 1700000000300 },
    { movie: null, watchedAt: 1700000000400 },
    null,
  ]);
  records.set(legacy, original);
  records.set("history", JSON.stringify([{ ...movie, added: 1700000000200 }]));
  const migrated = await start();
  const before = migrated.useLibrary.getState().data;
  assert.deepEqual(
    before.history.map((m) => [m.id, m.added]),
    [
      [100, 1700000000300],
      [99, 1700000000200],
    ],
  );
  assert.deepEqual(before.watched, []);
  await migrated.save("history", before.history[0], false);
  const reopened = await start();
  assert.deepEqual(
    reopened.useLibrary.getState().data.history.map((m) => m.id),
    [99],
  );
  await reopened.clearHistory();
  assert.deepEqual((await start()).useLibrary.getState().data.history, []);
  assert.equal(records.get(legacy), original);
  console.log(
    "Legacy detail history import, deduplication, removal and clear passed",
  );
  await exercise();
  const guest = await start();
  failKey = "watched";
  await assert.rejects(
    guest.save("watched", movie, false),
    /Storage write failed/,
  );
  assert.equal(guest.useLibrary.getState().data.watched.length, 1);
  failKey = undefined;
  console.log("Guest restart, concurrent saves and rollback passed");
  if (process.argv.includes("--cloud")) {
    const email = randomUUID() + "@example.test",
      password = randomUUID();
    await createUserWithEmailAndPassword(auth, email, password);
    await exercise();
    await signOut(auth);
    await signInWithEmailAndPassword(auth, email, password);
    const s = await start();
    assert.equal(s.useLibrary.getState().data.watched.length, 1);
    await s.save("ratings", { ...movie, score: 4 }, true);
    assert.equal(
      (await start()).useLibrary.getState().data.ratings[0].score,
      4,
    );
    const other = initializeApp({ projectId: "demo-filmx" }, "wrong-owner");
    try {
      const wrongDb = firestore.getFirestore(other);
      firestore.connectFirestoreEmulator(wrongDb, "127.0.0.1", 8080, {
        mockUserToken: { sub: "wrong-owner" },
      });
      s.config.db = wrongDb;
      await assert.rejects(s.save("ratings", { ...movie, score: 1 }, true), {
        code: "permission-denied",
      });
      await assert.rejects(s.save("watched", movie, false), {
        code: "permission-denied",
      });
      const rolledBack = s.useLibrary.getState();
      assert.equal(rolledBack.data.ratings[0].score, 4);
      assert.equal(rolledBack.data.watched.length, 1);
      assert.equal(rolledBack.denied, true);
      console.log("Permission denied and optimistic rollback passed");
    } finally {
      await deleteApp(other);
    }
    await signOut(auth);
    await assert.rejects(s.save("watched", movie, false));
    assert.equal((await start()).useLibrary.getState().data.ratings.length, 0);
    console.log(
      "Authenticated library restart, derived features and account isolation passed",
    );
  }
} finally {
  await deleteApp(app);
}
