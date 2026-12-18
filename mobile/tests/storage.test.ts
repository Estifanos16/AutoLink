import * as SecureStore from 'expo-secure-store';
import { clearSession, getSession, saveSession } from '../src/lib/storage';
import type { StoredSession, User } from '../src/lib/types';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockGet = SecureStore.getItemAsync as jest.Mock;
const mockSet = SecureStore.setItemAsync as jest.Mock;
const mockDelete = SecureStore.deleteItemAsync as jest.Mock;

const user: User = {
  id: 'u1',
  name: 'Test Driver',
  email: null,
  phone: '+251911234567',
  role: 'DRIVER',
  vehicle: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const session: StoredSession = { token: 'jwt-token', user };

describe('session storage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saves the session as JSON under a single key', async () => {
    await saveSession(session);
    expect(mockSet).toHaveBeenCalledWith(
      'autolink.session',
      JSON.stringify(session),
    );
  });

  it('returns null when nothing is stored', async () => {
    mockGet.mockResolvedValue(null);
    await expect(getSession()).resolves.toBeNull();
  });

  it('returns a valid stored session', async () => {
    mockGet.mockResolvedValue(JSON.stringify(session));
    await expect(getSession()).resolves.toEqual(session);
  });

  it('clears corrupted JSON and returns null', async () => {
    mockGet.mockResolvedValue('{not json');
    await expect(getSession()).resolves.toBeNull();
    expect(mockDelete).toHaveBeenCalledWith('autolink.session');
  });

  it('clears structurally invalid sessions', async () => {
    mockGet.mockResolvedValue(JSON.stringify({ token: 123 }));
    await expect(getSession()).resolves.toBeNull();
    expect(mockDelete).toHaveBeenCalledWith('autolink.session');
  });

  it('clears the stored session', async () => {
    await clearSession();
    expect(mockDelete).toHaveBeenCalledWith('autolink.session');
  });
});
