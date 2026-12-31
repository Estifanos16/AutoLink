import { apiRequest } from '../../lib/api';
import type { LanguageCode } from '../../lib/i18n';
import type {
  CategoryOption,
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
  lang?: LanguageCode;
}

function buildQuery(params: SystemQuery): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.category) qs.set('category', params.category);
  if (params.lang) qs.set('lang', params.lang);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function listSystems(params: SystemQuery = {}) {
  return apiRequest<Paginated<VehicleSystem>>(
    `/knowledge/systems${buildQuery(params)}`,
  );
}

export function listSystemCategories(lang?: LanguageCode) {
  const qs = lang ? `?lang=${lang}` : '';
  return apiRequest<{ data: CategoryOption[] }>(
    `/knowledge/systems/categories${qs}`,
  );
}

export function getSystem(id: string, lang?: LanguageCode) {
  return apiRequest<SystemDetail>(
    `/knowledge/systems/${id}${lang ? `?lang=${lang}` : ''}`,
  );
}

export function listSystemProcedures(
  systemId: string,
  pageSize = 10,
  lang?: LanguageCode,
) {
  const qs = new URLSearchParams({ systemId, pageSize: String(pageSize) });
  if (lang) qs.set('lang', lang);
  return apiRequest<Paginated<MaintenanceProcedure>>(
    `/knowledge/procedures?${qs.toString()}`,
  );
}

export function listSystemProblems(
  systemId: string,
  pageSize = 10,
  lang?: LanguageCode,
) {
  const qs = new URLSearchParams({ systemId, pageSize: String(pageSize) });
  if (lang) qs.set('lang', lang);
  return apiRequest<Paginated<VehicleProblem>>(
    `/knowledge/problems?${qs.toString()}`,
  );
}

export function listProblems(
  params: { page?: number; pageSize?: number; lang?: LanguageCode } = {},
) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.lang) qs.set('lang', params.lang);
  const s = qs.toString();
  return apiRequest<Paginated<VehicleProblem>>(
    `/knowledge/problems${s ? `?${s}` : ''}`,
  );
}
