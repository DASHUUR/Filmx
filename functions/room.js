const { randomUUID } = require("node:crypto");
const ttl = 2 * 60 * 60 * 1000;
function createRoom(uid, ids, now) {
  if (
    !Array.isArray(ids) ||
    ids.length < 2 ||
    ids.length > 40 ||
    ids.some((id) => !Number.isSafeInteger(id) || id < 1) ||
    new Set(ids).size !== ids.length
  )
    throw Error("invalid-argument");
  return {
    host: uid,
    expires: now + ttl,
    view: { nonce: randomUUID(), ids, expires: now + ttl, paired: false },
  };
}
function change(room, uid, { op, id, like, nonce }, now) {
  if (!room || room.expires <= now) throw Error("not-found");
  if (op === "join") {
    if (room.host === uid || room.guest) throw Error("already-exists");
    room.guest = uid;
    room.view.paired = true;
    return room;
  }
  if (room.view.nonce !== nonce || ![room.host, room.guest].includes(uid))
    throw Error("permission-denied");
  if (op === "leave") return null;
  if (op === "resume") return room;
  if (
    op !== "vote" ||
    !room.guest ||
    typeof like !== "boolean" ||
    !room.view.ids.includes(id)
  )
    throw Error("invalid-argument");
  const seat = room.host === uid ? "host" : "guest";
  room.votes ??= {};
  room.votes[seat] ??= {};
  const key = "m" + id;
  if (key in room.votes[seat]) {
    if (room.votes[seat][key] !== like) throw Error("already-exists");
    return room;
  }
  room.votes[seat][key] = like;
  if (room.votes.host?.[key] && room.votes.guest?.[key]) {
    room.view.matches ??= {};
    room.view.matches[key] = id;
  }
  return room;
}
module.exports = { createRoom, change };
