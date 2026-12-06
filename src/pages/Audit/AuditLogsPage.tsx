import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AuditAction } from '../../types/api';
import { auditService } from '../../services/auditService';
import { getErrorMessage } from '../../services/api';
import {
  AUDIT_ACTION_LABELS,
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  STUDENT_STATUS_LABELS,
  formatCLP,
  formatDate,
  formatDateTime,
} from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';

const ENTITIES = [
  { value: '', label: 'Todas las entidades' },
  { value: 'STUDENT', label: 'Alumno' },
  { value: 'MEMBERSHIP', label: 'Membresía' },
  { value: 'PAYMENT', label: 'Pago' },
  { value: 'EXPENSE', label: 'Gasto' },
  { value: 'MEMBERSHIP_PLAN', label: 'Plan de membresía' },
  { value: 'DAILY_PASS_PLAN', label: 'Plan pase diario' },
  { value: 'ATTENDANCE', label: 'Asistencia' },
  { value: 'USER', label: 'Usuario' },
];

const ACTIONS = Object.keys(AUDIT_ACTION_LABELS) as AuditAction[];

const DETAIL_KEY_LABELS: Record<string, string> = {
  username: 'Usuario',
  role: 'Rol',
  fullName: 'Nombre',
  phone: 'Teléfono',
  status: 'Estado',
  previousFullName: 'Nombre anterior',
  newFullName: 'Nuevo nombre',
  previousPhone: 'Teléfono anterior',
  newPhone: 'Nuevo teléfono',
  previousRole: 'Rol anterior',
  newRole: 'Nuevo rol',
  previousStatus: 'Estado anterior',
  newStatus: 'Nuevo estado',
  previousActive: 'Activo antes',
  newActive: 'Activo ahora',
  passwordReset: 'Contraseña restablecida',
  bootstrap: 'Bootstrap inicial',
  name: 'Plan',
  previousName: 'Nombre anterior',
  newName: 'Nuevo nombre',
  durationDays: 'Duración (días)',
  previousDurationDays: 'Duración anterior',
  newDurationDays: 'Nueva duración',
  price: 'Precio acordado',
  previousPrice: 'Precio anterior',
  newPrice: 'Nuevo precio',
  catalogPrice: 'Precio catálogo',
  scholarship: 'Becado',
  studentId: 'Alumno #',
  planId: 'Plan #',
  membershipId: 'Membresía #',
  previousMembershipId: 'Membresía anterior #',
  dailyPassPlanId: 'Pase diario #',
  planNameSnapshot: 'Plan',
  startDate: 'Inicio',
  endDate: 'Término',
  type: 'Tipo',
  amount: 'Monto',
  method: 'Método',
  remainingBalanceAfter: 'Saldo restante',
  validOn: 'Válido para',
  reason: 'Motivo',
  category: 'Categoría',
  expenseDate: 'Fecha gasto',
  attendedAt: 'Fecha visita',
};

const MONEY_KEYS = new Set([
  'price',
  'previousPrice',
  'newPrice',
  'catalogPrice',
  'amount',
  'remainingBalanceAfter',
]);

const DATE_KEYS = new Set(['startDate', 'endDate', 'validOn', 'expenseDate']);

function formatDetailValue(key: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  const str = String(value);
  if (MONEY_KEYS.has(key) && !Number.isNaN(Number(str))) return formatCLP(str);
  if (DATE_KEYS.has(key)) return formatDate(str);
  if (key === 'attendedAt') return formatDateTime(str);
  if (key === 'method' && str in PAYMENT_METHOD_LABELS) {
    return PAYMENT_METHOD_LABELS[str as keyof typeof PAYMENT_METHOD_LABELS];
  }
  if (key === 'type' && str in PAYMENT_TYPE_LABELS) {
    return PAYMENT_TYPE_LABELS[str as keyof typeof PAYMENT_TYPE_LABELS];
  }
  if (key === 'category' && str in EXPENSE_CATEGORY_LABELS) {
    return EXPENSE_CATEGORY_LABELS[str as keyof typeof EXPENSE_CATEGORY_LABELS];
  }
  if ((key === 'status' || key === 'previousStatus' || key === 'newStatus') && str in STUDENT_STATUS_LABELS) {
    return STUDENT_STATUS_LABELS[str as keyof typeof STUDENT_STATUS_LABELS];
  }
  return str;
}

function formatDetails(raw: string | null): string {
  if (!raw) return '—';
  try {
    const parsed = JSON.parse(raw) as unknown;
    const obj =
      typeof parsed === 'string'
        ? (JSON.parse(parsed) as Record<string, unknown>)
        : (parsed as Record<string, unknown>);
    if (obj && typeof obj === 'object') {
      return Object.entries(obj)
        .map(([k, v]) => `${DETAIL_KEY_LABELS[k] ?? k}: ${formatDetailValue(k, v)}`)
        .join(' · ');
    }
    return String(parsed);
  } catch {
    return raw;
  }
}

export function AuditLogsPage() {
  const [actionFilter, setActionFilter] = useState<AuditAction | ''>('');
  const [entityFilter, setEntityFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);

  const auditQuery = useQuery({
    queryKey: ['audit-logs', actionFilter, entityFilter, fromDate, toDate, page],
    queryFn: () =>
      auditService.findAll({
        action: actionFilter,
        entityName: entityFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        size: 25,
      }),
  });

  const data = auditQuery.data;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Auditoría del sistema</h1>
        <p className="text-sm text-slate-500">
          Registro trazable de descuentos, becas, anulaciones de pagos, cambios de precios y operaciones relevantes (solo dueño)
        </p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            {ENTITIES.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value as AuditAction | '');
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">Todas las acciones</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {AUDIT_ACTION_LABELS[a]}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(0);
            }}
            aria-label="Desde"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(0);
            }}
            aria-label="Hasta"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          <Button
            variant="secondary"
            onClick={() => {
              setActionFilter('');
              setEntityFilter('');
              setFromDate('');
              setToDate('');
              setPage(0);
            }}
          >
            Limpiar filtros
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {auditQuery.isLoading ? (
          <LoadingState label="Cargando auditoría..." />
        ) : auditQuery.error ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(auditQuery.error)} />
          </div>
        ) : !data || data.content.length === 0 ? (
          <EmptyState title="No hay registros de auditoría para los filtros seleccionados" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Usuario</th>
                    <th className="px-4 py-3">Acción</th>
                    <th className="px-4 py-3">Entidad</th>
                    <th className="px-4 py-3">Detalles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.content.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-slate-900">{item.userFullName}</p>
                        {item.username && <p className="text-[11px] text-slate-500">@{item.username}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={item.action.includes('VOIDED') || item.action.includes('CANCELLED') ? 'rose' : 'slate'}>
                          {AUDIT_ACTION_LABELS[item.action] ?? item.action}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {item.entityName} #{item.entityId}
                      </td>
                      <td className="max-w-md break-words px-4 py-3 text-xs text-slate-600">
                        {formatDetails(item.details)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
