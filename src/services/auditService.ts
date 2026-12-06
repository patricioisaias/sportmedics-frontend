import type { AuditAction, AuditLogItem, PagedResponse } from '../types/api';
import { apiRequest, buildQuery } from './api';

export const auditService = {
  findAll(params: {
    action?: AuditAction | '';
    entityName?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<AuditLogItem>> {
    const qs = buildQuery({
      action: params.action,
      entityName: params.entityName,
      fromDate: params.fromDate,
      toDate: params.toDate,
      page: params.page ?? 0,
      size: params.size ?? 25,
    });
    return apiRequest<PagedResponse<AuditLogItem>>(`/api/v1/audit-logs${qs}`);
  },
};
