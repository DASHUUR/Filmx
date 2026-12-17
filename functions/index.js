const { initializeApp } = require("firebase-admin/app");
const { getDatabase, ServerValue } = require("firebase-admin/database");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { randomInt } = require("node:crypto");
const { createRoom, change } = require("./room");
if (
  process.env.FUNCTIONS_EMULATOR === "true" &&
  process.env.GCLOUD_PROJECT === "demo-filmx"
)
  initializeApp({
    projectId: "demo-filmx",
    databaseURL: "https://demo-filmx-default-rtdb.firebaseio.com",
  });
else initializeApp();
const db = getDatabase(),
  rooms = db.ref("matchRooms");
exports.movieMatch = onCall({ maxInstances: 8 }, async ({ auth, data }) => {
  if (!auth || !auth.token.email_verified)
    throw new HttpsError("permission-denied", "Verify email");
  const uid = auth.uid,
    now = Date.now();
  const quota = await db.ref("matchLimits/" + uid).transaction((v) => {
    if (!v || v.until <= now) return { until: now + 60000, count: 1 };
    if (v.count < 60) return { ...v, count: v.count + 1 };
  });
  if (!quota.committed)
    throw new HttpsError("resource-exhausted", "Wait a minute");
  if (data?.op === "create") {
    let room;
    try {
      room = createRoom(uid, data.ids, now);
    } catch {
      throw new HttpsError("invalid-argument", "Candidates");
    }
    room.createdAt = ServerValue.TIMESTAMP;
    for (let i = 0; i < 8; i++) {
      const code = String(randomInt(100000, 1000000));
      const result = await rooms
        .child(code)
        .transaction((v) => (!v || v.expires <= now ? room : undefined));
      if (result.committed)
        return { code, seat: "host", nonce: room.view.nonce, seen: [] };
    }
    throw new HttpsError("unavailable", "Retry");
  }
  if (typeof data?.code !== "string" || !/^\d{6}$/.test(data.code))
    throw new HttpsError("invalid-argument", "Code");
  const ref = rooms.child(data.code);
  if (!(await ref.get()).exists())
    throw new HttpsError("not-found", "Unavailable");
  let reason = "not-found";
  const result = await ref.transaction((room) => {
    // An empty local cache must still compare against the server before aborting.
    if (!room) return null;
    try {
      return change(room, uid, data, Date.now());
    } catch (e) {
      reason = e.message;
      return undefined;
    }
  });
  if (!result.committed) throw new HttpsError(reason, "Unavailable");
  const r = result.snapshot.val();
  if (!r) {
    if (data.op === "leave") return { ended: true };
    throw new HttpsError("not-found", "Unavailable");
  }
  const seat = r.host === uid ? "host" : "guest";
  return {
    code: data.code,
    seat,
    nonce: r.view.nonce,
    seen: Object.keys(r.votes?.[seat] || {}).map((k) => Number(k.slice(1))),
  };
});
exports.expireRooms = onSchedule("every 30 minutes", async () => {
  for (const [root, field] of [
    [rooms, "expires"],
    [db.ref("matchLimits"), "until"],
  ]) {
    const now = Date.now(),
      snap = await root.orderByChild(field).endAt(now).limitToFirst(500).get();
    const work = [];
    snap.forEach((s) => {
      work.push(
        s.ref.transaction((v) => (v && v[field] <= now ? null : undefined)),
      );
    });
    await Promise.all(work);
  }
});
