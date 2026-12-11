// src/store/auth.store.ts
import { create } from 'zustand';
import { Platform } from 'react-native';
import { Preference, User } from '../types/user.types';
import { deleteItem, endWebSession, readItem, restoreLocalWebSession, restoreWebSession, usesLocalWebSessionStorage, writeItem } from '../services/auth.storage';
import { usesWebCookieSession } from '../services/localBaseUrl';
import { isTokenExpired } from '../utils/authToken';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (user: User, token: string | null) => Promise<void>;
  logout: () => Promise<void>;
  logoutIfTokenMatches: (token: string) => Promise<boolean>;
  hydrate: () => Promise<void>;
  updatePref:(user: User, token: string|null)=> Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  let sessionVersion = 0;
  let storageQueue: Promise<void> = Promise.resolve();

  const enqueueStorageOperation = (operation: () => Promise<void>) => {
    const queuedOperation = storageQueue.then(operation, operation);
    storageQueue = queuedOperation.catch(() => undefined);
    return queuedOperation;
  };

  return ({
  user: null,
  token: null,
  isLoading: true,

  login: async (user, token) => {
    const requestVersion = ++sessionVersion;
    await enqueueStorageOperation(async () => {
      if (requestVersion !== sessionVersion) return;
      if (token) await writeItem('token', token);
      else await deleteItem('token');
      if (requestVersion !== sessionVersion) return;
      if (Platform.OS !== 'web') await writeItem('user', JSON.stringify(user));
      if (requestVersion === sessionVersion) {
        set({ user, token });
      }
    });
  },

  logout: async () => {
    const requestVersion = ++sessionVersion;
    if (Platform.OS === 'web') await endWebSession();
    await enqueueStorageOperation(async () => {
      if (requestVersion !== sessionVersion) return;
      await deleteItem('token');
      if (requestVersion !== sessionVersion) return;
      await deleteItem('user');
      if (requestVersion === sessionVersion) {
        set({ user: null, token: null });
      }
    });
  },

  logoutIfTokenMatches: async (token) => {
    if (get().token !== token) return false;

    const requestVersion = ++sessionVersion;
    set({ user: null, token: null });
    await enqueueStorageOperation(async () => {
      if (requestVersion !== sessionVersion) return;
      await deleteItem('token');
      if (requestVersion !== sessionVersion) return;
      await deleteItem('user');
    });
    return true;
  },

  updatePref: async (user, token)=>{
    const requestVersion = sessionVersion;

    await enqueueStorageOperation(async () => {
      if (
        requestVersion !== sessionVersion ||
        !get().user ||
        get().token !== token
      ) {
        return;
      }

      await writeItem('user', JSON.stringify(user));

      if (
        requestVersion !== sessionVersion ||
        !get().user ||
        get().token !== token
      ) {
        return;
      }

      set({ user, token });
    });
  },

  hydrate: async () => {
    try {
      if (Platform.OS === 'web') {
        if (usesWebCookieSession) {
          const user = await restoreWebSession();
          if (user && typeof user === 'object') {
            set({ user: user as User, token: null });
          }
          return;
        }

        if (usesLocalWebSessionStorage) {
          const token = await readItem('token');
          if (!token) return;
          if (isTokenExpired(token)) {
            await deleteItem('token');
            return;
          }
          const user = await restoreLocalWebSession(token);
          if (user && typeof user === 'object') {
            set({ user: user as User, token });
          }
        }
        return;
      }
      const token = await readItem('token');
      const userStr = await readItem('user');
      if (token && userStr) {
        if (isTokenExpired(token)) {
          await deleteItem('token');
          await deleteItem('user');
          set({ user: null, token: null });
          return;
        }
        set({ user: JSON.parse(userStr), token });
      }
    } catch (e) {
      // If anything goes wrong reading storage, just start fresh
    } finally {
      set({ isLoading: false });
    }
  },
  });
});
