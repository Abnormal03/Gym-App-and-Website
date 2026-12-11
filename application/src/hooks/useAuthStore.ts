// src/hooks/useAuth.ts
import { useState } from 'react';
import { Platform } from 'react-native';
import { useGlobalSearchParams, useRouter } from 'expo-router';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';
import { LoginDTO, Preference, RegisterDTO, User } from '../types/user.types';
import { usesWebCookieSession } from '../services/localBaseUrl';
import { safeReturnTo } from '../utils/safeReturnTo';
import { getUserErrorMessage } from '../utils/apiError';

export const useAuth = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login, logout, user, token, updatePref } = useAuthStore();
  const router = useRouter();
  const params = useGlobalSearchParams<{ returnTo?: string | string[] }>();
  const requestedReturnTo = Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo;
  const finishAuth = (fallback = '/(drawer)/(tabs)') => {
    const returnTo = safeReturnTo(requestedReturnTo);
    router.replace((returnTo || fallback) as never);
  };

  const handleRegister = async (data: RegisterDTO) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authService.register(data);
      if (!response.token && !(Platform.OS === 'web' && usesWebCookieSession)) {
        throw new Error('Registration completed, but the sign-in session could not be created. Please sign in.');
      }
      await login(response.user, response.token ?? null);
      finishAuth();
    } catch (err) {
      setError(getUserErrorMessage(err, 'Registration could not be completed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (data: LoginDTO) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authService.login(data);
      if (!response.token && !(Platform.OS === 'web' && usesWebCookieSession)) {
        throw new Error('Sign-in did not return a session. Please try again.');
      }
      await login(response.user, response.token ?? null);
      finishAuth();
    } catch (err) {
      setError(getUserErrorMessage(err, 'Sign-in could not be completed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return {
    user,
    token,
    loading,
    error,
    handleLogin,
    handleRegister,
    handleLogout,
  };
};
