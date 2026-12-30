import { apiRequest } from '../../lib/api';
import type { LanguageCode } from '../../lib/i18n';
import type { CategoryOption, Guide, Paginated } from '../../lib/types';

interface GuideQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  lang?: LanguageCode;
}

function buildQuery(params: GuideQuery): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.category) qs.set('category', params.category);
  if (params.lang) qs.set('lang', params.lang);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function listGuides(params: GuideQuery = {}) {
  return apiRequest<Paginated<Guide>>(`/guides${buildQuery(params)}`);
}

export function getGuide(id: string, lang?: LanguageCode) {
  return apiRequest<Guide>(
    `/guides/${id}${lang ? `?lang=${lang}` : ''}`,
  );
}

export function listGuideCategories(lang?: LanguageCode) {
  const qs = lang ? `?lang=${lang}` : '';
  return apiRequest<{ data: CategoryOption[] }>(`/guides/categories${qs}`);
}
