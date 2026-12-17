import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import * as time from "../src/time.ts";
import * as model from "../src/model.ts";

const now = Date.now();
function withoutIntl(api, run) {
  const prior = globalThis.Intl;
  try {
    globalThis.Intl = api;
    run();
  } finally {
    globalThis.Intl = prior;
  }
}
test("comment time boundaries in both languages with missing or incomplete Intl", () => {
  class Broken {
    constructor() {
      throw new RangeError("unsupported locale");
    }
  }
  for (const intl of [
    Intl,
    undefined,
    {},
    { RelativeTimeFormat: Broken, DateTimeFormat: Broken },
    { RelativeTimeFormat: () => null },
  ]) {
    withoutIntl(intl, () => {
      for (const [minutes, en, mn] of [
        [-1, "Just now", "Саяхан"],
        [0, "Just now", "Саяхан"],
        [1, "1 minute ago", "1 минутын өмнө"],
        [5, "5 minutes ago", "5 минутын өмнө"],
        [60, "1 hour ago", "1 цагийн өмнө"],
        [120, "2 hours ago", "2 цагийн өмнө"],
        [1440, "1 day ago", "1 өдрийн өмнө"],
        [4320, "3 days ago", "3 өдрийн өмнө"],
      ]) {
        assert.equal(time.relativeTime(now - minutes * 60000, false, now), en);
        assert.equal(time.relativeTime(now - minutes * 60000, true, now), mn);
      }
      for (const bad of [
        null,
        undefined,
        NaN,
        Infinity,
        0,
        -1,
        "123",
        {},
        1e20,
      ]) {
        assert.equal(time.relativeTime(bad, true, now), "—");
        assert.equal(time.calendarDate(bad, false), "");
      }
      assert.equal(time.calendarDate("2025-02-29", true), "");
      assert.match(time.calendarDate("2024-02-29", true), /2024/);
    });
  }
});

test("incomplete movie data cannot trigger number or array method crashes", () => {
  assert.deepEqual(model.movieRows([null, {}, { id: 4, title: "Title" }]), [
    { id: 4, title: "Title" },
  ]);
  assert.deepEqual(model.movieRows(null), []);
  assert.deepEqual(model.ids({ genres: [null, { id: 6 }] }), [6]);
  for (const value of ["8", NaN, null, undefined])
    assert.equal(model.ratingText(value), "—");
});

// Render the real TSX with local data and inert native controls. No Firebase connections.
function renderScreen(path, mocks, firstState) {
  const exports = {};
  const { outputText } = ts.transpileModule(
    fs.readFileSync("src/" + path + ".tsx", "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  );
  let first = true;
  const react = {
    ...React,
    useState(initial) {
      const value = first && firstState !== undefined ? firstState : initial;
      first = false;
      return React.useState(value);
    },
  };
  const modules = { ...mocks, react, "react/jsx-runtime": jsx };
  new Function("exports", "require", outputText)(exports, (name) => {
    assert.ok(name in modules, name);
    return modules[name];
  });
  return exports.default;
}
test("Details with signed-in comments and Tickets render without Intl", () => {
  const box = ({ children }) => children ?? null;
  const movie = {
    id: 42,
    title: "Title",
    added: now,
    release_date: "2024-02-29",
    videos: {},
  };
  const state = {
    uid: "viewer",
    ready: true,
    data: { watched: [movie], ratings: [{ id: 42, score: -3 }] },
  };
  for (const mn of [true, false]) {
    const modules = {
      "../model": model,
      "../time": time,
      "../catalog": {},
      "../services/api/commentApi": {},
      "../components/Feed": { Row: box },
      "../components/Actions": { useWatched: () => null },
      "../store/extras": { useExtras: () => ({ hidden: [] }) },
      "../store/favoriteStore": {
        useLibrary: (select = (x) => x) => select(state),
      },
      "../ui": {
        Page: box,
        T: box,
        B: box,
        Art: box,
        Rail: box,
        Brand: box,
        useUI: () => ({ mn, low: true, t: (x) => x, c: {}, genre: String }),
      },
      "expo-router": { useLocalSearchParams: () => ({ id: "42" }) },
      "react-native": { View: box },
      "react-native-safe-area-context": {
        useSafeAreaInsets: () => ({ bottom: 0 }),
      },
      "react-native-reanimated": {
        __esModule: true,
        default: { View: box, ScrollView: box },
        useSharedValue: () => ({ value: 0 }),
        useAnimatedStyle: (fn) => fn(),
        useAnimatedScrollHandler: () => null,
      },
    };
    modules["../components/CommentSection"] = {
      __esModule: true,
      default: renderScreen("components/CommentSection", modules, [
        { id: "a", userName: "A", text: "Hello", createdAt: now - 300000 },
        { id: "b", text: "No timestamp" },
      ]),
    };
    const Details = renderScreen("screens/DetailsScreen", modules, movie);
    const Tickets = renderScreen("screens/TicketsScreen", modules);
    withoutIntl(undefined, () => {
      const html = renderToStaticMarkup(React.createElement(Details));
      assert.match(html, mn ? /5 минутын өмнө/ : /5 minutes ago/);
      assert.match(html, /No timestamp/);
      assert.match(
        renderToStaticMarkup(React.createElement(Tickets)),
        /Not rated/,
      );
    });
  }
});
