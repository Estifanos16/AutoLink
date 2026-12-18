import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from './api';
import { clearSession, getSession, saveSession } from './storage';
import type { User } from './types';
import {
  fetchMe,
  loginDriver,
  registerDriver,
  type RegisterInput,
} from '../features/auth/api';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (identifier: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  retrySession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const isAuthRejection = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);

  const restore = useCallback(async () => {
    setStatus('loading');

    const session = await getSession();
    if (!session) {
      setUser(null);
      setStatus('unauthenticated');
      return;
    }

    try {
      const freshUser = await fetchMe(session.token);
      setUser(freshUser);
      setStatus('authenticated');
    } catch (error) {
      if (isAuthRejection(error)) {
        // Token is definitively invalid or expired: drop it.
        await clearSession().catch(() => undefined);
        setUser(null);
        setStatus('unauthenticated');
      } else {
        // Offline, timeout, 5xx, etc.: keep the stored session and let the
        // user retry once connectivity returns.
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => {
    void restore();
  }, [restore]);

  const retrySession = useCallback(() => {
    void restore();
  }, [restore]);

  const login = useCallback(async (identifier: string, password: string) => {
    const { user: loggedInUser, token } = await loginDriver(
      identifier,
      password,
    );
    await saveSession({ token, user: loggedInUser });
    setUser(loggedInUser);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const { user: newUser, token } = await registerDriver(input);
    await saveSession({ token, user: newUser });
    setUser(newUser);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    await clearSession().catch(() => undefined);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, retrySession }),
    [status, user, login, register, logout, retrySession],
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
