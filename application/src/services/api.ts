// src/services/api.ts
import axios from 'axios';
import { readItem } from './auth.storage';
import { BASE_URL, usesWebCookieSession } from './localBaseUrl';
import { useAuthStore } from '../store/auth.store';
import { isExpiredTokenError } from '../utils/authToken';
import { ApiError } from '../utils/apiError';


const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  // Direct-to-API development uses Bearer auth and the backend's wildcard CORS
  // mode, which cannot be combined with credentialed browser requests. The
  // deployed same-origin Vercel bridge opts into credentials for its HttpOnly
  // cookie session.
  withCredentials: usesWebCookieSession,
  headers: { 'Content-Type': 'application/json' },
});

// Services receive response.data from the Axios interceptor below. Keep this
// helper as an identity function so callers can handle each endpoint's envelope.
export const unwrapApiResponse = <T,>(response: T): T => response;

// Attach JWT token to every request automatically
api.interceptors.request.use(async (config) => {
  const token = usesWebCookieSession ? null : await readItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Unwrap response.data and normalize errors
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const requestUrl = String(error.config?.url ?? '');
    const body = error.response?.data;
    const bodyRecord = body && typeof body === 'object'
      ? body as Record<string, unknown>
      : {};
    const nestedError = bodyRecord.error && typeof bodyRecord.error === 'object'
      ? bodyRecord.error as Record<string, unknown>
      : {};
    const serverMessage =
      (typeof bodyRecord.message === 'string' && bodyRecord.message) ||
      (typeof nestedError.message === 'string' && nestedError.message) ||
      (typeof bodyRecord.error === 'string' && bodyRecord.error) ||
      (typeof body === 'string' && body) ||
      '';
    const errorCode =
      (typeof bodyRecord.code === 'string' && bodyRecord.code) ||
      (typeof nestedError.code === 'string' && nestedError.code) ||
      undefined;
    const details = bodyRecord.details ?? nestedError.details ??
      bodyRecord.errors ?? nestedError.errors;
    const authorization = error.config?.headers?.get?.('Authorization') ??
      error.config?.headers?.Authorization;
    const requestToken = typeof authorization === 'string'
      ? authorization.replace(/^Bearer\s+/i, '').trim()
      : '';
    const isAuthRequest = /\/auth\/(?:login|register|logout)(?:\?|$)/i.test(requestUrl);
    const message = serverMessage || (() => {
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return 'The server took too long to respond. Please try again.';
      }
      if (!error.response) {
        return 'Could not reach the server. Check your internet connection and try again.';
      }
      if (status === 401 && isAuthRequest) {
        return 'Sign-in failed. Check your email or phone and password, then try again.';
      }
      if (status === 401) {
        return 'Your session has expired. Sign in again to continue.';
      }
      if (status === 403) return 'You do not have permission to do this.';
      if (status === 404) return 'The requested item could not be found.';
      if (status === 409) return 'This request conflicts with your current information. Review it and try again.';
      if (status === 422) return 'Some of the information is not valid. Review the details and try again.';
      if (status === 429) return 'Too many requests. Wait a moment and try again.';
      if (status && status >= 500) {
        return 'The server could not complete this request. Please try again later.';
      }
      return 'We could not complete this request. Check the information and try again.';
    })();
    const expiredSession = isExpiredTokenError(
      status,
      errorCode,
      String(message),
    );
    if (status === 401 && !isAuthRequest) {
      if (usesWebCookieSession) {
        void useAuthStore.getState().logout();
      } else if (expiredSession && requestToken) {
        // RootLayout observes the cleared session and redirects to login.
        void useAuthStore.getState().logoutIfTokenMatches(requestToken);
      }
    }
    return Promise.reject(new ApiError({
      message,
      status,
      code: errorCode,
      details,
      endpoint: requestUrl,
      method: String(error.config?.method ?? 'get').toUpperCase(),
    }));
  }
);

export default api;
