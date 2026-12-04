'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { SplashScreen } from '@/components/feedback/splash-screen';
import {
  apiRequest,
  refreshSessionOnce,
  registerAuthCallbacks,
} from '@/lib/api-client';
import { authStorage } from '@/lib/auth-storage';
import { unregisterActivePushOnLogout } from '@/lib/push-client';
import {
  AuthResponse,
  SwitchCompanyResponse,
  UserProfile,
} from '@/types/api';

interface AuthContextValue {
  user: UserProfile | null;
  bootstrapping: boolean;
  login: (email: string, password: string, companyId?: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  switchCompany: (companyId: string) => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [bootstrapping, setBootstrapping] = React.useState(true);

  React.useEffect(() => {
    registerAuthCallbacks({
      onUpdated: (auth) => setUser(auth.user),
      onExpired: () => {
        setUser(null);
        if (pathname !== '/login') {
          router.replace('/login');
        }
      },
    });
  }, [pathname, router]);

  React.useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const accessToken = authStorage.getAccessToken();
      const refreshToken = authStorage.getRefreshToken();

      if (!accessToken && !refreshToken) {
        if (active) setBootstrapping(false);
        return;
      }

      try {
        if (accessToken) {
          const profile = await apiRequest<UserProfile>('/auth/me', {
            silentLoader: true,
          });
          if (active) {
            setUser(profile);
            if (profile.activeCompany?.companyId) {
              authStorage.setActiveCompanyId(profile.activeCompany.companyId);
            }
          }
          return;
        }
      } catch {
        // Fallback to refresh token below
      }

      if (refreshToken) {
        const refreshed = await refreshSessionOnce();
        if (active && refreshed) {
          setUser(refreshed.user);
        }
      } else {
        authStorage.clear();
      }
    }

    hydrateSession().finally(() => {
      if (active) setBootstrapping(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const login = React.useCallback(
    async (email: string, password: string, companyId?: string) => {
      const data = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, ...(companyId ? { companyId } : {}) }),
        skipAuth: true,
        skipCompanyHeader: true,
      });

      authStorage.setTokens(data.tokens.accessToken, data.tokens.refreshToken);
      authStorage.setActiveCompanyId(data.user.activeCompany?.companyId ?? null);
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const logout = React.useCallback(async () => {
    const refreshToken = authStorage.getRefreshToken();
    try {
      await unregisterActivePushOnLogout();
      if (refreshToken) {
        await apiRequest('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      }
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      authStorage.clear();
      setUser(null);
      router.replace('/login');
    }
  }, [router]);

  const logoutAll = React.useCallback(async () => {
    try {
      await unregisterActivePushOnLogout();
      await apiRequest('/auth/logout-all', { method: 'POST' });
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      authStorage.clear();
      setUser(null);
      router.replace('/login');
    }
  }, [router]);

  const switchCompany = React.useCallback(async (companyId: string) => {
    const data = await apiRequest<SwitchCompanyResponse>('/auth/switch-company', {
      method: 'POST',
      body: JSON.stringify({ companyId }),
    });
    authStorage.setTokens(data.accessToken);
    authStorage.setActiveCompanyId(companyId);
    setUser(data.user);
  }, []);

  const refreshProfile = React.useCallback(async () => {
    try {
      const profile = await apiRequest<UserProfile>('/auth/me');
      setUser(profile);
      if (profile.activeCompany?.companyId) {
        authStorage.setActiveCompanyId(profile.activeCompany.companyId);
      }
      return profile;
    } catch {
      return null;
    }
  }, []);

  if (bootstrapping) {
    return <SplashScreen />;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        bootstrapping,
        login,
        logout,
        logoutAll,
        switchCompany,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
