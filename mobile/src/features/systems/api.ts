import { apiRequest } from '../../lib/api';
import type {
  MaintenanceProcedure,
  Paginated,
  SystemDetail,
  VehicleProblem,
  VehicleSystem,
} from '../../lib/types';

export interface SystemQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
}

function buildQuery(params: SystemQuery): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.category) qs.set('category', params.category);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function listSystems(params: SystemQuery = {}) {
  return apiRequest<Paginated<VehicleSystem>>(
    `/knowledge/systems${buildQuery(params)}`,
  );
}

export function listSystemCategories() {
  return apiRequest<{ data: string[] }>('/knowledge/systems/categories');
}

export function getSystem(id: string) {
  return apiRequest<SystemDetail>(`/knowledge/systems/${id}`);
}

export function listSystemProcedures(systemId: string, pageSize = 10) {
  return apiRequest<Paginated<MaintenanceProcedure>>(
    `/knowledge/procedures?systemId=${systemId}&pageSize=${pageSize}`,
  );
}

export function listSystemProblems(systemId: string, pageSize = 10) {
  return apiRequest<Paginated<VehicleProblem>>(
    `/knowledge/problems?systemId=${systemId}&pageSize=${pageSize}`,
  );
}

export function listProblems(params: { page?: number; pageSize?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const s = qs.toString();
  return apiRequest<Paginated<VehicleProblem>>(
    `/knowledge/problems${s ? `?${s}` : ''}`,
  );
}
