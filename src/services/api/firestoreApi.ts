import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
} from "firebase/firestore";

import { auth, db } from "../../config/firebase";
import { Movie } from "../../types/movie";
import { movieDocument, savedRows } from "../../model";

export type MovieList = "favorites" | "watchlist";

// Хэрэглэгчийн эрхийг шалгах
const checkUser = (userId: string) => {
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    throw new Error("Unauthorized user.");
  }
};

// Firestore collection-ийн зам
const getMovieCollection = (userId: string, list: MovieList) => {
  checkUser(userId);

  return collection(db, "users", userId, list);
};

// Undefined утгуудыг цэвэрлэх
const cleanMovie = (movie: Movie): Movie =>
  movieDocument({ ...movie, added: Date.now() }, false);

// READ — Хадгалсан кинонуудыг татах
export const getSavedMovies = async (
  userId: string,
  list: MovieList,
): Promise<Movie[]> => {
  const snapshot = await getDocs(getMovieCollection(userId, list));

  const movies = snapshot.docs.map((document) => document.data() as Movie);

  return savedRows(movies);
};

// CREATE / UPDATE — Кино хадгалах
export const saveMovie = async (
  userId: string,
  list: MovieList,
  movie: Movie,
): Promise<void> => {
  const movieRef = doc(getMovieCollection(userId, list), String(movie.id));

  await setDoc(movieRef, cleanMovie(movie));
};

// DELETE — Хадгалсан кино устгах
export const removeMovie = async (
  userId: string,
  list: MovieList,
  movieId: number,
): Promise<void> => {
  const movieRef = doc(getMovieCollection(userId, list), String(movieId));

  await deleteDoc(movieRef);
};
