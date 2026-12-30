import { apiRequest } from '../../lib/api';
import type { AuthResponse, User } from '../../lib/types';

export interface RegisterInput {
  name: string;
  password: string;
  email?: string;
  phone?: string;
  vehicleModelId: string;
  preferredLanguage?: 'en' | 'am';
}

export function registerDriver(input: RegisterInput): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: input,
  });
}

export function loginDriver(
  identifier: string,
  password: string,
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
}

export function fetchMe(token: string): Promise<User> {
  return apiRequest<User>('/auth/me', { token });
}

export function changePassword(
  token: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
    token,
  });
}
