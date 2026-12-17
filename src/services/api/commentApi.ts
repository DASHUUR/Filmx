import {
  ref,
  push,
  set,
  onValue,
  update,
  remove,
  serverTimestamp,
} from "firebase/database";

import { auth, rtdb } from "../../config/firebase";
import { Comment } from "../../types/comment";

// Нэвтэрсэн хэрэглэгч шалгах
const requireUser = async () => {
  await auth.authStateReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login first.");
  }

  return user;
};

// Сэтгэгдлийн текст шалгах
const validateText = (text: string): string => {
  const value = text.trim();

  if (!value || value.length > 500) {
    throw new Error("Comment must contain 1-500 characters.");
  }

  return value;
};

// CREATE - Сэтгэгдэл нэмэх
export const addComment = async (
  movieId: number,
  text: string,
  replyTo?: string,
): Promise<void> => {
  const user = await requireUser();
  const value = validateText(text);

  const commentsRef = ref(rtdb, `comments/${movieId}`);

  const newCommentRef = push(commentsRef);

  const comment = {
    userId: user.uid,
    userName: (user.displayName?.trim() || "User").slice(0, 100),
    text: value,
    createdAt: serverTimestamp(),
    ...(replyTo ? { replyTo } : {}),
  };

  await set(newCommentRef, comment);
};

// READ + REALTIME - Сэтгэгдэл сонсох
export const subscribeToComments = (
  movieId: number,
  callback: (comments: Comment[]) => void,
  onError?: (error: Error) => void,
): (() => void) => {
  const commentsRef = ref(rtdb, `comments/${movieId}`);

  return onValue(
    commentsRef,
    (snapshot) => {
      const comments: Comment[] = [];

      snapshot.forEach((child) => {
        const data = child.val();
        if (
          !child.key ||
          typeof data?.text !== "string" ||
          typeof data.userId !== "string"
        )
          return;

        comments.push({
          id: child.key,
          userId: data.userId,
          userName: typeof data.userName === "string" ? data.userName : "—",
          text: data.text,
          createdAt: Number.isFinite(data.createdAt) ? data.createdAt : 0,
          editedAt: data.editedAt,
          replyTo: data.replyTo,
        });
      });

      comments.sort((a, b) => b.createdAt - a.createdAt);

      callback(comments);
    },
    (error) => {
      onError?.(error);
    },
  );
};

// UPDATE - Сэтгэгдэл засах
export const updateComment = async (
  movieId: number,
  commentId: string,
  text: string,
): Promise<void> => {
  await requireUser();

  const value = validateText(text);

  const commentRef = ref(rtdb, `comments/${movieId}/${commentId}`);

  await update(commentRef, {
    text: value,
    editedAt: serverTimestamp(),
  });
};

// DELETE - Сэтгэгдэл устгах
export const deleteComment = async (
  movieId: number,
  commentId: string,
): Promise<void> => {
  await requireUser();

  const commentRef = ref(rtdb, `comments/${movieId}/${commentId}`);

  await remove(commentRef);
};

export type Likes = Record<string, Record<string, boolean>>;
export function watchLikes(
  movie: number,
  setLikes: (v: Likes) => void,
  error: () => void,
) {
  return onValue(
    ref(rtdb, "commentLikes/" + movie),
    (s) => setLikes(s.val() || {}),
    error,
  );
}
export async function like(movie: number, id: string, removeLike: boolean) {
  const user = await requireUser();
  const entry = ref(rtdb, "commentLikes/" + movie + "/" + id + "/" + user.uid);
  if (removeLike) await remove(entry);
  else await set(entry, true);
}
