export type UserRole = 'DRIVER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface StoredSession {
  token: string;
  user: User;
}
