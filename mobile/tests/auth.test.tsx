import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { AuthProvider, useAuth } from '../src/lib/auth';
import { ApiError } from '../src/lib/api';
import { clearSession, getSession, saveSession } from '../src/lib/storage';
import {
  fetchMe,
  loginDriver,
  registerDriver,
} from '../src/features/auth/api';
import type { User } from '../src/lib/types';

jest.mock('../src/lib/storage', () => ({
  saveSession: jest.fn(),
  getSession: jest.fn(),
  clearSession: jest.fn(),
}));

jest.mock('../src/features/auth/api', () => ({
  fetchMe: jest.fn(),
  loginDriver: jest.fn(),
  registerDriver: jest.fn(),
  changePassword: jest.fn(),
}));

const mockGetSession = getSession as jest.Mock;
const mockSaveSession = saveSession as jest.Mock;
const mockClearSession = clearSession as jest.Mock;
const mockFetchMe = fetchMe as jest.Mock;
const mockLoginDriver = loginDriver as jest.Mock;
const mockRegisterDriver = registerDriver as jest.Mock;

const WAIT = { timeout: 5000 };

const user: User = {
  id: 'u1',
  name: 'Test Driver',
  email: 'driver@example.com',
  phone: null,
  role: 'DRIVER',
  vehicle: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function Probe() {
  const {
    status,
    user: currentUser,
    login,
    register,
    logout,
    retrySession,
  } = useAuth();
  return (
    <>
      <Text testID="status">{status}</Text>
      <Text testID="user">{currentUser?.name ?? 'none'}</Text>
      <Pressable
        testID="login"
        onPress={() => void login('driver@example.com', 'password123')}
      />
      <Pressable
        testID="register"
        onPress={() =>
          void register({
            name: 'New Driver',
            email: 'new@example.com',
            password: 'password123',
            vehicleModelId: 'model-1',
          })
        }
      />
      <Pressable testID="logout" onPress={() => void logout()} />
      <Pressable testID="retry" onPress={retrySession} />
    </>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

const expectStatus = (text: string) =>
  waitFor(
    () => expect(screen.getByTestId('status')).toHaveTextContent(text),
    WAIT,
  );

describe('AuthProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSaveSession.mockResolvedValue(undefined);
    mockClearSession.mockResolvedValue(undefined);
  });

  it('restores the session when the backend validates the token', async () => {
    mockGetSession.mockResolvedValue({ token: 'jwt', user });
    mockFetchMe.mockResolvedValue(user);

    renderAuth();

    await expectStatus('authenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('Test Driver');
    expect(mockFetchMe).toHaveBeenCalledWith('jwt');
  });

  it('clears an invalid/expired stored token and shows unauthenticated', async () => {
    mockGetSession.mockResolvedValue({ token: 'expired', user });
    mockFetchMe.mockRejectedValue(
      new ApiError(401, 'Authentication required'),
    );

    renderAuth();

    await expectStatus('unauthenticated');
    expect(mockClearSession).toHaveBeenCalled();
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });

  it('preserves the session and shows error state on network failure', async () => {
    mockGetSession.mockResolvedValue({ token: 'jwt', user });
    mockFetchMe.mockRejectedValue(new ApiError(0, 'Network error'));

    renderAuth();

    await expectStatus('error');
    expect(mockClearSession).not.toHaveBeenCalled();
  });

  it('preserves the session and shows error state on 5xx', async () => {
    mockGetSession.mockResolvedValue({ token: 'jwt', user });
    mockFetchMe.mockRejectedValue(new ApiError(503, 'Service unavailable'));

    renderAuth();

    await expectStatus('error');
    expect(mockClearSession).not.toHaveBeenCalled();
  });

  it('recovers to authenticated when retry succeeds after a network failure', async () => {
    mockGetSession.mockResolvedValue({ token: 'jwt', user });
    mockFetchMe
      .mockRejectedValueOnce(new ApiError(0, 'Network error'))
      .mockResolvedValueOnce(user);

    renderAuth();
    await expectStatus('error');

    await act(async () => {
      fireEvent.press(screen.getByTestId('retry'));
    });

    await expectStatus('authenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('Test Driver');
    expect(mockClearSession).not.toHaveBeenCalled();
  });

  it('clears the session when retry later returns 401', async () => {
    mockGetSession.mockResolvedValue({ token: 'jwt', user });
    mockFetchMe
      .mockRejectedValueOnce(new ApiError(0, 'Network error'))
      .mockRejectedValueOnce(new ApiError(401, 'Authentication required'));

    renderAuth();
    await expectStatus('error');

    await act(async () => {
      fireEvent.press(screen.getByTestId('retry'));
    });

    await expectStatus('unauthenticated');
    expect(mockClearSession).toHaveBeenCalled();
  });

  it('shows unauthenticated when no session is stored', async () => {
    mockGetSession.mockResolvedValue(null);

    renderAuth();

    await expectStatus('unauthenticated');
    expect(mockFetchMe).not.toHaveBeenCalled();
  });

  it('login persists the session and authenticates', async () => {
    mockGetSession.mockResolvedValue(null);
    mockLoginDriver.mockResolvedValue({ user, token: 'jwt' });

    renderAuth();
    await expectStatus('unauthenticated');

    await act(async () => {
      fireEvent.press(screen.getByTestId('login'));
    });

    expect(mockLoginDriver).toHaveBeenCalledWith(
      'driver@example.com',
      'password123',
    );
    expect(mockSaveSession).toHaveBeenCalledWith({ token: 'jwt', user });
    await expectStatus('authenticated');
  });

  it('register persists the session and authenticates', async () => {
    mockGetSession.mockResolvedValue(null);
    mockRegisterDriver.mockResolvedValue({ user, token: 'jwt' });

    renderAuth();
    await expectStatus('unauthenticated');

    await act(async () => {
      fireEvent.press(screen.getByTestId('register'));
    });

    expect(mockRegisterDriver).toHaveBeenCalledWith({
      name: 'New Driver',
      email: 'new@example.com',
      password: 'password123',
      vehicleModelId: 'model-1',
    });
    expect(mockSaveSession).toHaveBeenCalledWith({ token: 'jwt', user });
    await expectStatus('authenticated');
  });

  it('logout clears the session and returns to unauthenticated', async () => {
    mockGetSession.mockResolvedValue({ token: 'jwt', user });
    mockFetchMe.mockResolvedValue(user);

    renderAuth();
    await expectStatus('authenticated');

    await act(async () => {
      fireEvent.press(screen.getByTestId('logout'));
    });

    expect(mockClearSession).toHaveBeenCalled();
    await expectStatus('unauthenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });
});
