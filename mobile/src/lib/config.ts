const DEFAULT_API_URL = 'http://localhost:3000';

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') ?? DEFAULT_API_URL;

export const API_V1 = `${API_URL}/api/v1`;
