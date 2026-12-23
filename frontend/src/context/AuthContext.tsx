import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  authService,
  clearAccessToken,
  decodeJwtClaims,
  type AuthResult,
} from '../services/authService';
import type {
  AuthSessionMode,
  AuthUser,
  ChangePasswordRequest,
  CompanyRegistrationRequest,
  JwtClaims,
  LoginRequest,
  RegisterRequest,
  SetPasswordRequest,
  UpdateProfileRequest,
} from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  claims: JwtClaims | null;
  authMode: AuthSessionMode | null;
  isInitializing: boolean;
  authError: string | null;
  rotationCount: number;
  login: (req: LoginRequest) => Promise<void>;
  register: (req: RegisterRequest) => Promise<void>;
  startOAuth2: (provider: 'google' | 'github') => Promise<void>;
  refreshSession: () => Promise<void>;
  updateProfile: (req: UpdateProfileRequest) => Promise<AuthUser>;
  uploadAvatar: (file: File) => Promise<AuthUser>;
  deleteAvatar: () => Promise<AuthUser>;
  changePassword: (req: ChangePasswordRequest) => Promise<void>;
  setPassword: (req: SetPasswordRequest) => Promise<AuthUser>;
  registerCompany: (req: CompanyRegistrationRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  continueAsGuest: () => void;
  openAuthPage: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthSessionMode | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [rotationCount, setRotationCount] = useState<number>(0);

  const applyAuthResult = useCallback((result: AuthResult, isRotation: boolean) => {
    setUser(result.user);
    setAccessTokenState(result.accessToken);
    setAuthMode(result.mode);
    setAuthError(null);
    if (isRotation) {
      setRotationCount((count) => count + 1);
    }
  }, []);

  const claims = useMemo(() => {
    if (!accessToken) return null;
    return decodeJwtClaims(accessToken);
  }, [accessToken]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapSession() {
      const isOAuthCallback =
        window.location.pathname === '/auth/oauth2/callback' ||
        new URLSearchParams(window.location.search).has('code');

      if (isOAuthCallback) {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const oauthError = params.get('error');
        window.history.replaceState({}, '', '/');

        if (oauthError) {
          if (!cancelled) {
            const cleaned = decodeURIComponent(oauthError);
            setAuthError(`Xác thực OAuth2 không hoàn tất (${cleaned}).`);
            setIsInitializing(false);
          }
          return;
        }

        if (code) {
          try {
            const exchanged = await authService.exchangeOAuth2Code(code);
            if (!cancelled) {
              applyAuthResult(exchanged, false);
            }
          } catch (err) {
            if (!cancelled) {
              setAuthError(
                err instanceof Error
                  ? err.message
                  : 'Không thể đổi mã xác thực OAuth2 sang JWT.'
              );
            }
          } finally {
            if (!cancelled) setIsInitializing(false);
          }
          return;
        }
      }

      try {
        const silent = await authService.refreshAccessToken();
        if (!cancelled) {
          applyAuthResult(silent, false);
        }
      } catch {
        // First visit without an HttpOnly refresh cookie simply shows AuthPage.
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    }

    void bootstrapSession();
    return () => {
      cancelled = true;
    };
  }, [applyAuthResult]);

  // Proactive silent refresh 60 seconds before JWT expiration when connected to live Gateway.
  useEffect(() => {
    if (authMode !== 'LIVE_JWT' || !claims?.exp) return;
    const msUntilRefresh = claims.exp * 1000 - Date.now() - 60_000;
    const timer = window.setTimeout(() => {
      void authService
        .refreshAccessToken()
        .then((res) => applyAuthResult(res, true))
        .catch(() => {
          clearAccessToken();
          setUser(null);
          setAccessTokenState(null);
          setAuthMode(null);
        });
    }, Math.max(5_000, msUntilRefresh));

    return () => window.clearTimeout(timer);
  }, [authMode, claims, applyAuthResult]);

  const login = useCallback(
    async (req: LoginRequest) => {
      setAuthError(null);
      try {
        const res = await authService.login(req);
        applyAuthResult(res, false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Đăng nhập thất bại.';
        setAuthError(msg);
        throw err;
      }
    },
    [applyAuthResult]
  );

  const register = useCallback(
    async (req: RegisterRequest) => {
      setAuthError(null);
      try {
        const res = await authService.register(req);
        applyAuthResult(res, false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Đăng ký tài khoản thất bại.';
        setAuthError(msg);
        throw err;
      }
    },
    [applyAuthResult]
  );

  const startOAuth2 = useCallback(
    async (provider: 'google' | 'github') => {
      setAuthError(null);
      try {
        const res = await authService.loginWithOAuth2(provider);
        if (res) {
          applyAuthResult(res, false);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể kết nối OAuth2.';
        setAuthError(msg);
        throw err;
      }
    },
    [applyAuthResult]
  );

  const refreshSession = useCallback(async () => {
    const res = await authService.refreshAccessToken();
    applyAuthResult(res, true);
  }, [applyAuthResult]);

  const updateProfile = useCallback(
    async (req: UpdateProfileRequest): Promise<AuthUser> => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để chỉnh sửa hồ sơ.');
      }
      const updated = await authService.updateProfile(user, req);
      setUser(updated);
      return updated;
    },
    [user]
  );

  const uploadAvatar = useCallback(
    async (file: File): Promise<AuthUser> => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để tải ảnh đại diện.');
      }
      const updated = await authService.uploadAvatar(user, file);
      setUser(updated);
      return updated;
    },
    [user]
  );

  const deleteAvatar = useCallback(async (): Promise<AuthUser> => {
    if (!user) {
      throw new Error('Bạn cần đăng nhập để xóa ảnh đại diện.');
    }
    const updated = await authService.deleteAvatar(user);
    setUser(updated);
    return updated;
  }, [user]);

  const changePassword = useCallback(
    async (req: ChangePasswordRequest): Promise<void> => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để đổi mật khẩu.');
      }
      await authService.changePassword(user, req);
    },
    [user]
  );

  const setPassword = useCallback(
    async (req: SetPasswordRequest): Promise<AuthUser> => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để đặt mật khẩu cục bộ.');
      }
      const updated = await authService.setPassword(user, req);
      setUser(updated);
      return updated;
    },
    [user]
  );

  const registerCompany = useCallback(
    async (req: CompanyRegistrationRequest): Promise<AuthUser> => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để đăng ký hồ sơ doanh nghiệp.');
      }
      const result = await authService.registerCompany(user, req);
      applyAuthResult(result, true);
      return result.user;
    },
    [user, applyAuthResult]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setAccessTokenState(null);
    setAuthMode(null);
    setRotationCount(0);
    setAuthError(null);
  }, []);

  const continueAsGuest = useCallback(() => {
    setAuthError(null);
    setUser(null);
    setAccessTokenState(null);
    setAuthMode('GUEST');
  }, []);

  const openAuthPage = useCallback(() => {
    setAuthError(null);
    if (authMode === 'GUEST') {
      setAuthMode(null);
    }
  }, [authMode]);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      claims,
      authMode,
      isInitializing,
      authError,
      rotationCount,
      login,
      register,
      startOAuth2,
      refreshSession,
      updateProfile,
      uploadAvatar,
      deleteAvatar,
      changePassword,
      setPassword,
      registerCompany,
      logout,
      continueAsGuest,
      openAuthPage,
      clearError,
    }),
    [
      user,
      accessToken,
      claims,
      authMode,
      isInitializing,
      authError,
      rotationCount,
      login,
      register,
      startOAuth2,
      refreshSession,
      updateProfile,
      uploadAvatar,
      deleteAvatar,
      changePassword,
      setPassword,
      registerCompany,
      logout,
      continueAsGuest,
      openAuthPage,
      clearError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
