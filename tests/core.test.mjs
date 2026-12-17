import test from "node:test";
import assert from "node:assert/strict";
import { dna, merge, recommend, unique, savedRows } from "../src/model.ts";
import { Children, createElement } from "react";
import room from "../functions/room.js";
import fs from "node:fs";
import "./runtime.mjs";
const a = {
  id: 1,
  runtime: 90,
  genre_ids: [28],
  release_date: "1999-10-10",
  vote_average: 7,
};
const b = { id: 2, genre_ids: [18], vote_average: 8 };
test("Firestore Timestamp and archived watched records retain their dates", () => {
  const rows = savedRows([
    { ...a, added: { seconds: 1700000000, nanoseconds: 123000000 } },
    b,
  ]);
  assert.equal(rows[0].added, 1700000000123);
  assert.equal(rows[1].added, undefined);
});
test("Home refresh boundaries stay distinct when React flattens siblings", () => {
  const source = fs.readFileSync("src/screens/HomeScreen.tsx", "utf8");
  const prefixes = ["Hero", "Animated.View"].map((name) => {
    const start = source.indexOf("<" + name, source.indexOf("<RefreshControl"));
    assert.ok(start >= 0);
    return source
      .slice(start)
      .match(/^<[^\s]+\s+key=\{`([^$`]+)\$\{refresh\}`\}/)?.[1];
  });
  assert.ok(prefixes.every(Boolean));
  const keys = (refresh) =>
    Children.toArray(
      prefixes.map((prefix) =>
        createElement("View", { key: prefix + refresh }),
      ),
    ).map((child) => child.key);
  assert.equal(new Set([...keys(0), ...keys(1), ...keys(2)]).size, 6);
});
test("overlapping actor pages update a person once and preserve namesakes", () => {
  const first = { id: 9, name: "Lee" };
  const updated = { ...first, photo: "new" };
  const other = { id: 10, name: "Lee" };
  assert.deepEqual(unique([first, other, updated]), [updated, other]);
});
test("library keys normalize legacy ids without changing saved records", () => {
  const latest = { ...a, added: 40 };
  const rows = [latest, { ...a, id: "1", added: 10 }, b, { id: null }];
  assert.deepEqual(savedRows(rows), [latest, b]);
  assert.equal(rows[1].id, "1");
});
test("DNA counts explicit viewing only and uses known runtimes", () => {
  assert.equal(dna([a], [], []).minutes, 0);
  const s = dna([a], [a, b], [{ ...a, score: 5 }]);
  assert.equal(s.average, 5);
  assert.equal(s.minutes, 90);
  assert.equal(s.decade, 1990);
  assert.equal(s.genres[0].p, 67);
});
test("merge keeps cloud versions", () =>
  assert.deepEqual(merge([a, b], [{ ...a, title: "cloud" }]), [b]));
test("taste ranking excludes watched, rated and duplicates", () =>
  assert.deepEqual(recommend([b, a, a], [a], [b], []), [a]));
test("room capacity, private choices, retries and expiry", () => {
  const r = room.createRoom("a", [1, 2], 100),
    nonce = r.view.nonce;
  const act = (uid, op, like = true, id = 1) =>
    room.change(r, uid, { op, nonce, id, like }, 200);
  assert.throws(() => act("a", "join"));
  act("b", "join");
  assert.throws(() => act("c", "join"));
  assert.throws(() => act("c", "vote"));
  act("a", "vote");
  assert.equal(r.view.matches, undefined);
  assert.equal(r.view.votes, undefined);
  act("b", "vote");
  act("b", "vote");
  assert.deepEqual(r.view.matches, { m1: 1 });
  assert.throws(() => act("a", "vote", false));
  act("a", "vote", false, 2);
  act("b", "vote", true, 2);
  assert.deepEqual(r.view.matches, { m1: 1 });
  assert.throws(() => room.change(r, "a", { op: "resume", nonce }, r.expires));
  assert.throws(() => room.change(r, "a", { op: "leave", nonce: "old" }, 300));
  assert.equal(act("a", "leave"), null);
});
test("route files and one router entry", () => {
  assert.equal(
    JSON.parse(fs.readFileSync("package.json")).main,
    "expo-router/entry",
  );
  for (const route of [
    "(tabs)/index",
    "(tabs)/Favorites",
    "(tabs)/Discover",
    "(tabs)/Profile",
    "(tabs)/Search",
    "Login",
    "Register",
    "ForgotPassword",
    "MovieDetails",
    "Browse",
    "Match",
    "DNA",
    "Settings",
  ])
    assert.ok(fs.existsSync("src/app/" + route + ".tsx"));
});

import {
  milestones,
  mutual,
  ticketId,
  validDate,
  savedEntry,
  ownerKey,
  recap,
} from "../src/model.ts";
import { translations } from "../src/i18n.ts";
test("local match keeps deck order and only mutual likes", () => {
  assert.deepEqual(mutual([a, b, a], [2, 1], [1, 1]), [a]);
  assert.deepEqual(mutual([a, b], [1], [2]), []);
});
test("guest serialization and undo retain watched date, never date an archive", () => {
  const watched = savedEntry(a, "watched", undefined, false, 1700000000000);
  const reloaded = JSON.parse(JSON.stringify(watched));
  assert.equal(ticketId(reloaded), ticketId(watched));
  assert.equal(
    savedEntry(reloaded, "watched", undefined, true).added,
    watched.added,
  );
  assert.equal(validDate(savedEntry(b, "watched", undefined, true)), undefined);
  assert.notEqual(ticketId(a), ticketId(b));
});
test("month/year use local calendar, exclude missing dates and preserve all-time", () => {
  const now = new Date(2026, 11, 15);
  const rows = {
    watched: [
      a,
      { ...b, added: new Date(2026, 10, 1).getTime() },
      { ...a, id: 3, added: new Date(2026, 11, 1).getTime() },
    ],
  };
  assert.deepEqual(
    [0, 1, 2].map((i) => recap(rows, i, now).watchedCount),
    [1, 2, 3],
  );
  assert.equal(recap(rows, 0, now).minutes, 90);
});
test("account switches isolate preferences and snapshots", () => {
  for (const label of ["snapshot", "extras"])
    assert.equal(
      new Set(
        [null, "guest", "visitor", "alice", "bob"].map((x) =>
          ownerKey(x, label),
        ),
      ).size,
      5,
    );
});
test("real achievements exclude history", () => {
  assert.equal(milestones({ history: [a] }, 0)[0].count, 0);
  assert.deepEqual(
    milestones({ watched: [a, b] }, 3).map((x) => x.count),
    [2, 2, 2, 2, 0, 2, 3, 0],
  );
});
test("selected genres influence ordering without changing the input", () => {
  const items = [b, a];
  assert.equal(recommend(items, [], [], [], [28])[0].id, 1);
  assert.equal(items[0], b);
});
test("translation dictionary covers all static labels", () => {
  for (const path of fs
    .readdirSync("src", { recursive: true })
    .filter((p) => p.endsWith(".tsx"))) {
    const file = fs.readFileSync("src/" + path, "utf8");
    for (const [, key] of file.matchAll(/\bt\(\s*["']([^"'\n]+)["']\s*[,)]/g))
      assert.ok(translations[key]?.trim(), key);
  }
});
