import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, ApiError } from './api';
import { clearSession, getSession, saveSession } from './storage';
import type { User } from './types';
import {
  changePassword as changePasswordRequest,
  fetchMe,
  loginDriver,
  registerDriver,
  type RegisterInput,
} from '../features/auth/api';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  token: string | null;
  login: (identifier: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  retrySession: () => void;
  updateProfile: (input: {
    name?: string;
    email?: string;
    phone?: string;
    vehicleModelId?: string | null;
  }) => Promise<User>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const isAuthRejection = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const restore = useCallback(async () => {
    const session = await getSession();
    if (!session) {
      setUser(null);
      setToken(null);
      setStatus('unauthenticated');
      return;
    }

    try {
      const freshUser = await fetchMe(session.token);
      setUser(freshUser);
      setToken(session.token);
      setStatus('authenticated');
    } catch (error) {
      if (isAuthRejection(error)) {
        // Token is definitively invalid or expired: drop it.
        await clearSession().catch(() => undefined);
        setUser(null);
        setToken(null);
        setStatus('unauthenticated');
      } else {
        // Offline, timeout, 5xx, etc.: keep the stored session and let the
        // user retry once connectivity returns.
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => {
    // Deferred so session restore never blocks the initial render and all
    // state updates inside restore() happen asynchronously.
    const timeout = setTimeout(() => void restore(), 0);
    return () => clearTimeout(timeout);
  }, [restore]);

  const retrySession = useCallback(() => {
    setStatus('loading');
    void restore();
  }, [restore]);

  const login = useCallback(async (identifier: string, password: string) => {
    const { user: loggedInUser, token: jwt } = await loginDriver(
      identifier,
      password,
    );
    await saveSession({ token: jwt, user: loggedInUser });
    setUser(loggedInUser);
    setToken(jwt);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const { user: newUser, token: jwt } = await registerDriver(input);
    await saveSession({ token: jwt, user: newUser });
    setUser(newUser);
    setToken(jwt);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    await clearSession().catch(() => undefined);
    setUser(null);
    setToken(null);
    setStatus('unauthenticated');
  }, []);

  const updateProfile = useCallback(
    async (input: {
      name?: string;
      email?: string;
      phone?: string;
      vehicleModelId?: string | null;
    }) => {
      if (!token || !user) {
        throw new ApiError(401, 'Not authenticated');
      }
      const updated = await apiRequest<User>('/auth/me', {
        method: 'PATCH',
        body: input,
        token,
      });
      setUser(updated);
      await saveSession({ token, user: updated }).catch(() => undefined);
      return updated;
    },
    [token, user],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!token) {
        throw new ApiError(401, 'Not authenticated');
      }
      await changePasswordRequest(token, currentPassword, newPassword);
    },
    [token],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      token,
      login,
      register,
      logout,
      retrySession,
      updateProfile,
      changePassword,
    }),
    [
      status,
      user,
      token,
      login,
      register,
      logout,
      retrySession,
      updateProfile,
      changePassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export { ApiError };
