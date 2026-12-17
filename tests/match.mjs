import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  applyActionCode,
} from "firebase/auth";
import {
  getFunctions,
  connectFunctionsEmulator,
  httpsCallable,
} from "firebase/functions";
import {
  getDatabase,
  connectDatabaseEmulator,
  get,
  ref,
} from "firebase/database";
import assert from "node:assert/strict";
const projectId = "demo-filmx",
  apps = [];
async function person(name) {
  const app = initializeApp(
    {
      apiKey: "demo-key",
      projectId,
      databaseURL: "https://demo-filmx-default-rtdb.firebaseio.com",
    },
    name,
  );
  apps.push(app);
  const auth = getAuth(app),
    fn = getFunctions(app),
    db = getDatabase(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFunctionsEmulator(fn, "127.0.0.1", 5001);
  connectDatabaseEmulator(db, "127.0.0.1", 9000);
  const email = name + "@example.com";
  const { user } = await createUserWithEmailAndPassword(
    auth,
    email,
    "demo-password",
  );
  await sendEmailVerification(user);
  const { oobCodes } = await (
    await fetch(
      "http://127.0.0.1:9099/emulator/v1/projects/demo-filmx/oobCodes",
    )
  ).json();
  await applyActionCode(auth, oobCodes.find((x) => x.email === email).oobCode);
  await user.getIdToken(true);
  return {
    call: async (data) => (await httpsCallable(fn, "movieMatch")(data)).data,
    read: (path) => get(ref(db, path)).then((s) => s.val()),
  };
}
try {
  const a = await person("first"),
    b = await person("second"),
    other = await person("third");
  const { code, nonce } = await a.call({ op: "create", ids: [11, 22] });
  assert.match(code, /^[0-9]{6}$/);
  const path = "matchRooms/" + code;
  await assert.rejects(a.call({ op: "join", code }));
  console.log("Joining room");
  await b.call({ op: "join", code });
  console.log("Joined");
  await assert.rejects(other.call({ op: "join", code }));
  await assert.rejects(other.read(path + "/view"));
  await assert.rejects(b.read(path + "/votes"));
  const vote = { op: "vote", code, nonce, id: 11, like: true };
  await a.call(vote);
  assert.equal((await b.read(path + "/view")).matches, undefined);
  await Promise.all([a.call(vote), b.call(vote)]);
  assert.deepEqual((await b.read(path + "/view")).matches, { m11: 11 });
  assert.deepEqual((await a.call({ op: "resume", nonce, code })).seen, [11]);
  await b.call({ op: "leave", code, nonce });
  await assert.rejects(a.call({ op: "resume", code, nonce }));
  console.log("Match lifecycle passed");
} finally {
  await Promise.all(apps.map((a) => deleteApp(a)));
}
// Close the CLI process after all assertions and SDK cleanup. Auth may keep refresh timers alive.
process.exit(0);
