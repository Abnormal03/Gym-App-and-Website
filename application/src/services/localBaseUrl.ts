import { Platform } from 'react-native';

const API_PORT = 5000;
const LOCAL_API_URL = Platform.select({
  android: 'http://10.0.2.2:' + API_PORT,
  ios: 'http://localhost:' + API_PORT,
  default: 'http://localhost:' + API_PORT,
})!;

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const cookieSessionEnabled = process.env.EXPO_PUBLIC_WEB_SESSION === 'cookie';
const apiOrigin = Platform.OS === 'web' && cookieSessionEnabled
  ? '/api'
  : configuredApiUrl || LOCAL_API_URL;
export const BASE_URL = apiOrigin.endsWith('/api') ? apiOrigin : apiOrigin + '/api';
export const usesWebCookieSession = Platform.OS === 'web' && cookieSessionEnabled;
