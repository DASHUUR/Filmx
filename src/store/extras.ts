import storage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { ownerKey, Item } from "../model";
import { auth } from "../config/firebase";
type Extras = {
  uid: string | null;
  ready: boolean;
  genres: number[];
  picks: Item[];
  hidden: string[];
  unlocked: number[];
  photo: string;
};
const empty: Extras = {
  uid: null,
  ready: false,
  genres: [],
  picks: [],
  hidden: [],
  unlocked: [],
  photo: "",
};
export const useExtras = create<Extras>(() => empty);
let epoch = 0;
export async function readExtras(uid: string | null) {
  const token = ++epoch;
  useExtras.setState({ ...empty, uid });
  try {
    const raw = await storage.getItem(ownerKey(uid, "extras"));
    if (token === epoch)
      useExtras.setState({
        ...empty,
        ...JSON.parse(raw || "{}"),
        uid,
        ready: true,
      });
  } catch {
    if (token === epoch) useExtras.setState({ ready: false });
  }
}
let queue = Promise.resolve();
export function updateExtras(
  patch: Partial<Omit<Extras, "uid" | "ready">>,
  uid = auth.currentUser?.uid ?? null,
) {
  const token = epoch;
  const job = queue.then(async () => {
    const s = useExtras.getState();
    if (
      !s.ready ||
      token !== epoch ||
      uid !== s.uid ||
      uid !== (auth.currentUser?.uid ?? null)
    )
      throw Error();
    const next = { ...s, ...patch };
    await storage.setItem(ownerKey(uid, "extras"), JSON.stringify(next));
    if (token === epoch) useExtras.setState(next);
  });
  queue = job.catch(() => {});
  return job;
}
