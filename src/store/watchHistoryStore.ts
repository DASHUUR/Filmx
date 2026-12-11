import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { Movie } from '../types/movie';

export interface WatchHistoryItem {
  movie: Movie;
  watchedAt: number;
}

interface WatchHistoryState {
  history: WatchHistoryItem[];
  hydrated: boolean;
  loadHistory: () => Promise<void>;
  addToHistory: (movie: Movie) => Promise<void>;
  removeFromHistory: (movieId: number) => Promise<void>;
  clearHistory: () => Promise<void>;
}

const HISTORY_KEY = '@filmx/watch-history';
const HISTORY_LIMIT = 10;

const isWatchHistoryItem = (value: unknown): value is WatchHistoryItem => {
  if (!value || typeof value !== 'object') return false;

  const item = value as Partial<WatchHistoryItem>;
  return (
    !!item.movie &&
    typeof item.movie.id === 'number' &&
    typeof item.watchedAt === 'number'
  );
};

export const useWatchHistoryStore = create<WatchHistoryState>((set, get) => ({
  history: [],
  hydrated: false,

  loadHistory: async () => {
    try {
      const storedHistory = await AsyncStorage.getItem(HISTORY_KEY);
      const parsedHistory: unknown = storedHistory
        ? JSON.parse(storedHistory)
        : [];

      set({
        history: Array.isArray(parsedHistory)
          ? parsedHistory.filter(isWatchHistoryItem).slice(0, HISTORY_LIMIT)
          : [],
        hydrated: true,
      });
    } catch (error) {
      console.log('LOAD WATCH HISTORY ERROR:', error);
      set({ history: [], hydrated: true });
    }
  },

  addToHistory: async (movie) => {
    const history = get().history.filter(
      (item) => item.movie.id !== movie.id,
    );
    const updatedHistory = [
      { movie, watchedAt: Date.now() },
      ...history,
    ].slice(0, HISTORY_LIMIT);

    set({ history: updatedHistory });

    try {
      await AsyncStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(updatedHistory),
      );
    } catch (error) {
      console.log('SAVE WATCH HISTORY ERROR:', error);
      set({ history });
    }
  },

  removeFromHistory: async (movieId) => {
    const updatedHistory = get().history.filter(
      (item) => item.movie.id !== movieId,
    );

    set({ history: updatedHistory });

    try {
      await AsyncStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(updatedHistory),
      );
    } catch (error) {
      console.log('REMOVE WATCH HISTORY ERROR:', error);
    }
  },

  clearHistory: async () => {
    set({ history: [] });

    try {
      await AsyncStorage.removeItem(HISTORY_KEY);
    } catch (error) {
      console.log('CLEAR WATCH HISTORY ERROR:', error);
    }
  },
}));
