import { apiRequest } from '../../lib/api';
import type { LanguageCode } from '../../lib/i18n';
import type {
  BrandDetail,
  ModelOverview,
  Paginated,
  VehicleBrand,
  VehicleModel,
} from '../../lib/types';

interface QueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  brandId?: string;
}

function buildQuery(params: QueryParams): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.brandId) qs.set('brandId', params.brandId);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function listBrands(page = 1, pageSize = 50) {
  return apiRequest<Paginated<VehicleBrand>>(
    `/vehicles/brands${buildQuery({ page, pageSize })}`,
  );
}

export function getBrand(id: string) {
  return apiRequest<BrandDetail>(`/vehicles/brands/${id}`);
}

export function listModels(params: QueryParams = {}) {
  return apiRequest<Paginated<VehicleModel>>(
    `/vehicles/models${buildQuery(params)}`,
  );
}

export function getModel(id: string) {
  return apiRequest<VehicleModel>(`/vehicles/models/${id}`);
}

export function getModelOverview(id: string, lang?: LanguageCode) {
  return apiRequest<ModelOverview>(
    `/vehicles/models/${id}/overview${lang ? `?lang=${lang}` : ''}`,
  );
}
