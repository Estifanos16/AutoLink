export type UserRole = 'DRIVER' | 'ADMIN';

export interface VehicleSummary {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  vehicle: VehicleSummary | null;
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

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface VehicleBrand {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleModel {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  brandId: string;
  brand: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface BrandDetail extends VehicleBrand {
  models: VehicleModel[];
}

export interface Guide {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  category: string;
  isPublished: boolean;
  publishedAt: string | null;
  authorId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AssistanceStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'CANCELLED';

export interface AssistanceRequest {
  id: string;
  description: string;
  status: AssistanceStatus;
  driverId: string;
  createdAt: string;
  updatedAt: string;
}
