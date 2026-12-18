import * as SecureStore from 'expo-secure-store';
import type { StoredSession } from './types';

const SESSION_KEY = 'autolink.session';

export async function saveSession(session: StoredSession): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function getSession(): Promise<StoredSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as StoredSession).token !== 'string' ||
      typeof (parsed as StoredSession).user !== 'object' ||
      (parsed as StoredSession).user === null
    ) {
      await clearSession();
      return null;
    }

    return parsed as StoredSession;
  } catch {
    await clearSession().catch(() => undefined);
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
