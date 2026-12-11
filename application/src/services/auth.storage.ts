import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { BASE_URL, usesWebCookieSession } from './localBaseUrl';

// Browser credentials are deliberately memory-only for local development.
// Production uses the HttpOnly session cookie issued by the Vercel API bridge.
const webMemory = new Map<string, string>();
export const usesLocalWebSessionStorage =
  Platform.OS === 'web' &&
  !usesWebCookieSession &&
  process.env.NODE_ENV === 'development';

export const readItem = async (key: string) => {
  if (Platform.OS !== 'web') return SecureStore.getItemAsync(key);
  if (usesLocalWebSessionStorage && key === 'token' && typeof window !== 'undefined') {
    return window.sessionStorage.getItem(key);
  }
  return webMemory.get(key) ?? null;
};

export const writeItem = async (key: string, value: string) => {
  if (Platform.OS === 'web') {
    if (usesWebCookieSession && key === 'token') {
      webMemory.delete(key);
      return;
    }
    if (usesLocalWebSessionStorage && key === 'token' && typeof window !== 'undefined') {
      window.sessionStorage.setItem(key, value);
      webMemory.delete(key);
      return;
    }
    webMemory.set(key, value);
    return;
  }

  await SecureStore.setItemAsync(key, value);
};

export const deleteItem = async (key: string) => {
  if (Platform.OS === 'web') {
    webMemory.delete(key);
    if (usesLocalWebSessionStorage && key === 'token' && typeof window !== 'undefined') {
      window.sessionStorage.removeItem(key);
    }
    return;
  }

  await SecureStore.deleteItemAsync(key);
};

export const endWebSession = async () => {
  if (Platform.OS !== 'web' || !usesWebCookieSession || typeof window === 'undefined') return;
  try {
    await fetch(`${BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
  } catch {
    // Clear local app state even when the network is unavailable.
  }
};

export const restoreWebSession = async () => {
  if (Platform.OS !== 'web' || !usesWebCookieSession || typeof window === 'undefined') return null;
  try {
    const response = await fetch(`${BASE_URL}/users/me`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload?.user ?? payload?.data?.user ?? null;
  } catch {
    return null;
  }
};

export const restoreLocalWebSession = async (token: string) => {
  if (!usesLocalWebSessionStorage || typeof window === 'undefined') return null;
  try {
    const response = await fetch(`${BASE_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload?.user ?? payload?.data?.user ?? null;
  } catch {
    return null;
  }
};
