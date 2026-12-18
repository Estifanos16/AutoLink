import { apiRequest } from '../../lib/api';
import type { Guide, Paginated } from '../../lib/types';

interface GuideQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
}

function buildQuery(params: GuideQuery): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.category) qs.set('category', params.category);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function listGuides(params: GuideQuery = {}) {
  return apiRequest<Paginated<Guide>>(`/guides${buildQuery(params)}`);
}

export function getGuide(id: string) {
  return apiRequest<Guide>(`/guides/${id}`);
}

export function listGuideCategories() {
  return apiRequest<{ data: string[] }>('/guides/categories');
}
