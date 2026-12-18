import { apiRequest } from '../../lib/api';
import type {
  AssistanceRequest,
  AssistanceStatus,
  Paginated,
} from '../../lib/types';

export function createAssistanceRequest(
  description: string,
  token: string,
): Promise<AssistanceRequest> {
  return apiRequest<AssistanceRequest>('/assistance-requests', {
    method: 'POST',
    body: { description },
    token,
  });
}

export function listAssistanceRequests(
  token: string,
  params: { page?: number; pageSize?: number; status?: AssistanceStatus } = {},
): Promise<Paginated<AssistanceRequest>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.status) qs.set('status', params.status);
  const s = qs.toString();
  return apiRequest<Paginated<AssistanceRequest>>(
    `/assistance-requests${s ? `?${s}` : ''}`,
    { token },
  );
}

export function getAssistanceRequest(
  id: string,
  token: string,
): Promise<AssistanceRequest> {
  return apiRequest<AssistanceRequest>(`/assistance-requests/${id}`, { token });
}
