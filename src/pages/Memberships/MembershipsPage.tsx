import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, CreditCard, Plus, RefreshCw } from 'lucide-react';
import type { Membership, MembershipStatus, PaymentMethod } from '../../types/api';
import { membershipService } from '../../services/membershipService';
import { planService } from '../../services/planService';
import { studentService } from '../../services/studentService';
import { paymentService } from '../../services/paymentService';
import { getErrorMessage } from '../../services/api';
import {
  MEMBERSHIP_STATUS_LABELS,
  formatCLP,
  formatDate,
  todayIso,
} from '../../utils/format';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';

type ViewMode = 'all' | 'expiring';
type PricingMode = 'catalog' | 'discount' | 'scholarship';

const STATUS_TONE: Record<MembershipStatus, BadgeTone> = {
  ACTIVE: 'emerald',
  EXPIRED: 'rose',
  CANCELLED: 'slate',
};

function computeInclusiveEndDate(startDateIso: string, durationDays: number): string {
  const [y, m, d] = startDateIso.split('-').map(Number);
  if (!y || !m || !d || durationDays <= 0) return '—';
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + durationDays - 1);
  return dt.toISOString().slice(0, 10);
}

export function MembershipsPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [statusFilter, setStatusFilter] = useState<MembershipStatus | ''>('');
  const [expiringDays, setExpiringDays] = useState(7);
  const [page, setPage] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [renewTarget, setRenewTarget] = useState<Membership | null>(null);
  const [payTarget, setPayTarget] = useState<Membership | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Membership | null>(null);

  const membershipsQuery = useQuery({
    queryKey: ['memberships', statusFilter, page],
    queryFn: () => membershipService.findAll({ status: statusFilter, page, size: 15 }),
    enabled: viewMode === 'all',
  });

  const expiringQuery = useQuery({
    queryKey: ['memberships', 'expiring', expiringDays],
    queryFn: () => membershipService.findExpiring(expiringDays),
    enabled: viewMode === 'expiring',
  });

  const activePlansQuery = useQuery({
    queryKey: ['membership-plans', true],
    queryFn: () => planService.findMembershipPlans(true),
  });

  const activeStudentsQuery = useQuery({
    queryKey: ['students', 'active-select'],
    queryFn: () => studentService.findAll({ status: 'ACTIVE', page: 0, size: 200 }),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    void queryClient.invalidateQueries({ queryKey: ['payments'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['student'] });
  };

  const cancelMutation = useMutation({
    mutationFn: (id: number) => membershipService.cancel(id),
    onSuccess: (cancelled) => {
      invalidateAll();
      setCancelTarget(null);
      setFeedback({
        tone: 'success',
        message: `Membresía #${cancelled.id} de ${cancelled.studentFullName} cancelada.`,
      });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  const rows: Membership[] =
    viewMode === 'all' ? (membershipsQuery.data?.content ?? []) : (expiringQuery.data ?? []);
  const isLoading = viewMode === 'all' ? membershipsQuery.isLoading : expiringQuery.isLoading;
  const queryError = viewMode === 'all' ? membershipsQuery.error : expiringQuery.error;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Membresías</h1>
          <p className="text-sm text-slate-500">
            Contratación, renovación manual, becados/descuentos y control de saldos pendientes
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Contratar membresía
        </Button>
      </div>

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      {/* Barra de vistas y filtros */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button
              variant={viewMode === 'all' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('all')}
            >
              Todas
            </Button>
            <Button
              variant={viewMode === 'expiring' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('expiring')}
            >
              Próximas a vencer
            </Button>
          </div>

          {viewMode === 'all' ? (
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as MembershipStatus | '');
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="">Todos los estados</option>
              <option value="ACTIVE">Vigentes</option>
              <option value="EXPIRED">Vencidas</option>
              <option value="CANCELLED">Canceladas</option>
            </select>
          ) : (
            <select
              value={expiringDays}
              onChange={(e) => setExpiringDays(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
            >
              <option value={7}>Próximos 7 días</option>
              <option value={15}>Próximos 15 días</option>
              <option value={30}>Próximos 30 días</option>
            </select>
          )}
        </div>
      </Card>

      {/* Tabla */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingState label="Cargando membresías..." />
        ) : queryError ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(queryError)} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={
              viewMode === 'expiring'
                ? `Sin membresías por vencer en los próximos ${expiringDays} días`
                : 'No hay membresías para mostrar'
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Alumno / Plan</th>
                    <th className="px-4 py-3">Vigencia</th>
                    <th className="px-4 py-3">Acordado</th>
                    <th className="px-4 py-3">Pagado / Saldo</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          to={`/students/${m.studentId}`}
                          className="font-medium text-slate-900 hover:text-emerald-700"
                        >
                          {m.studentFullName}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <span>{m.planNameSnapshot}</span>
                          {m.price === 0 && <Badge tone="sky">Becado</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>
                          {formatDate(m.startDate)} – {formatDate(m.endDate)}
                        </div>
                        <span className="text-xs text-slate-400">{m.durationDays} días</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{formatCLP(m.price)}</td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-emerald-700">Pagado: {formatCLP(m.paidAmount)}</div>
                        <div
                          className={`text-xs font-semibold ${
                            m.balance > 0 ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          Saldo: {formatCLP(m.balance)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[m.status]}>
                          {MEMBERSHIP_STATUS_LABELS[m.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {m.status !== 'CANCELLED' && m.balance > 0 && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setPayTarget(m)}
                              title="Registrar pago"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Pagar
                            </Button>
                          )}
                          {m.status !== 'CANCELLED' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setRenewTarget(m)}
                              title="Renovar manualmente"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Renovar
                            </Button>
                          )}
                          {m.status === 'ACTIVE' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setCancelTarget(m)}
                              title="Cancelar membresía"
                            >
                              <Ban className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {viewMode === 'all' && membershipsQuery.data && (
              <Pagination page={membershipsQuery.data.page} onPageChange={setPage} />
            )}
          </>
        )}
      </Card>

      {/* Modal: Contratar */}
      <ContractMembershipModal
        open={createOpen}
        students={activeStudentsQuery.data?.content ?? []}
        plans={activePlansQuery.data ?? []}
        onClose={() => setCreateOpen(false)}
        onSuccess={(created) => {
          invalidateAll();
          setFeedback({
            tone: 'success',
            message: `Membresía creada para ${created.studentFullName} (${formatDate(created.startDate)} al ${formatDate(created.endDate)}).`,
          });
        }}
      />

      {/* Modal: Renovar */}
      <RenewMembershipModal
        membership={renewTarget}
        plans={activePlansQuery.data ?? []}
        onClose={() => setRenewTarget(null)}
        onSuccess={(renewed) => {
          invalidateAll();
          setFeedback({
            tone: 'success',
            message: `Renovación creada para ${renewed.studentFullName} (${formatDate(renewed.startDate)} al ${formatDate(renewed.endDate)}).`,
          });
        }}
      />

      {/* Modal: Pago rápido */}
      <QuickPayMembershipModal
        membership={payTarget}
        onClose={() => setPayTarget(null)}
        onSuccess={(paid) => {
          invalidateAll();
          setFeedback({
            tone: 'success',
            message: `Pago de ${formatCLP(paid.amount)} registrado correctamente.`,
          });
        }}
      />

      {/* Modal: Cancelar */}
      <Modal
        open={cancelTarget !== null}
        title="Cancelar membresía"
        onClose={() => setCancelTarget(null)}
      >
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              ¿Confirmas cancelar la membresía <strong>{cancelTarget.planNameSnapshot}</strong> de{' '}
              <strong>{cancelTarget.studentFullName}</strong>? Se conservará en el historial y no se
              eliminarán pagos previos.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCancelTarget(null)}>
                Volver
              </Button>
              <Button
                variant="danger"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(cancelTarget.id)}
              >
                {cancelMutation.isPending ? 'Cancelando...' : 'Sí, cancelar membresía'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ContractMembershipModal({
  open,
  students,
  plans,
  onClose,
  onSuccess,
}: {
  open: boolean;
  students: Array<{ id: number; firstName: string; lastName: string }>;
  plans: Array<{ id: number; name: string; durationDays: number; price: number }>;
  onClose: () => void;
  onSuccess: (created: Membership) => void;
}) {
  const [studentId, setStudentId] = useState('');
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState(todayIso);
  const [pricingMode, setPricingMode] = useState<PricingMode>('catalog');
  const [discountPrice, setDiscountPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setError(null);
      setStudentId(students[0]?.id ? String(students[0].id) : '');
      setPlanId(plans[0]?.id ? String(plans[0].id) : '');
      setStartDate(todayIso());
      setPricingMode('catalog');
      setDiscountPrice('');
    }
  }, [open, students, plans]);

  const selectedPlan = useMemo(
    () => plans.find((p) => String(p.id) === planId) ?? null,
    [plans, planId],
  );

  const previewEndDate = selectedPlan
    ? computeInclusiveEndDate(startDate, selectedPlan.durationDays)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!studentId || !planId) {
      setError('Selecciona un alumno y un plan activo');
      return;
    }

    let agreedPrice: number | null = null;
    if (pricingMode === 'scholarship') {
      agreedPrice = 0;
    } else if (pricingMode === 'discount') {
      const parsed = Number(discountPrice);
      if (Number.isNaN(parsed) || parsed < 0) {
        setError('Ingresa un precio acordado válido (mayor o igual a 0)');
        return;
      }
      agreedPrice = parsed;
    }

    setSubmitting(true);
    try {
      const created = await membershipService.create({
        studentId: Number(studentId),
        planId: Number(planId),
        startDate: startDate || null,
        agreedPrice,
      });
      onSuccess(created);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="Contratar membresía" onClose={onClose}>
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Alumno activo *</label>
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Plan *</label>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.durationDays} días ({formatCLP(p.price)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Fecha de inicio *</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {previewEndDate && (
            <p className="mt-1 text-xs text-slate-500">
              Vencimiento inclusivo estimado: <strong>{formatDate(previewEndDate)}</strong>
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">Tarifa acordada</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['catalog', 'Precio plan'],
                ['discount', 'Descuento'],
                ['scholarship', 'Becado ($0)'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPricingMode(mode)}
                className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                  pricingMode === mode
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {pricingMode === 'discount' && (
            <div className="mt-2">
              <input
                type="number"
                min={0}
                step="any"
                value={discountPrice}
                onChange={(e) => setDiscountPrice(e.target.value)}
                placeholder="Ej. 18000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
          {pricingMode === 'scholarship' && (
            <p className="mt-2 text-xs text-sky-700">
              La membresía quedará con precio $0 y saldo pendiente $0 (sin deuda).
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Contratando...' : 'Confirmar contratación'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RenewMembershipModal({
  membership,
  plans,
  onClose,
  onSuccess,
}: {
  membership: Membership | null;
  plans: Array<{ id: number; name: string; durationDays: number; price: number }>;
  onClose: () => void;
  onSuccess: (renewed: Membership) => void;
}) {
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>('catalog');
  const [discountPrice, setDiscountPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (membership) {
      setError(null);
      setPlanId(String(membership.planId));
      setStartDate('');
      setPricingMode('catalog');
      setDiscountPrice('');
    }
  }, [membership]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!membership) return;
    setError(null);

    let agreedPrice: number | null = null;
    if (pricingMode === 'scholarship') {
      agreedPrice = 0;
    } else if (pricingMode === 'discount') {
      const parsed = Number(discountPrice);
      if (Number.isNaN(parsed) || parsed < 0) {
        setError('Ingresa un precio acordado válido');
        return;
      }
      agreedPrice = parsed;
    }

    setSubmitting(true);
    try {
      const renewed = await membershipService.renew(membership.id, {
        planId: planId ? Number(planId) : null,
        startDate: startDate || null,
        agreedPrice,
      });
      onSuccess(renewed);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={membership !== null}
      title={membership ? `Renovar — ${membership.studentFullName}` : 'Renovar membresía'}
      onClose={onClose}
    >
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}
      {membership && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Membresía anterior: <strong>{membership.planNameSnapshot}</strong> (vence el{' '}
            <strong>{formatDate(membership.endDate)}</strong>). Si dejas la fecha de inicio vacía, una
            renovación anticipada comenzará automáticamente al día siguiente del vencimiento; si ya venció,
            comenzará hoy.
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Plan para la renovación</label>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.durationDays} días ({formatCLP(p.price)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Fecha de inicio personalizada (opcional)
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Tarifa acordada</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['catalog', 'Precio plan'],
                  ['discount', 'Descuento'],
                  ['scholarship', 'Becado ($0)'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPricingMode(mode)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium ${
                    pricingMode === mode
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {pricingMode === 'discount' && (
              <input
                type="number"
                min={0}
                step="any"
                value={discountPrice}
                onChange={(e) => setDiscountPrice(e.target.value)}
                placeholder="Monto acordado CLP"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Renovando...' : 'Confirmar renovación'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function QuickPayMembershipModal({
  membership,
  onClose,
  onSuccess,
}: {
  membership: Membership | null;
  onClose: () => void;
  onSuccess: (payment: { amount: number }) => void;
}) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (membership) {
      setError(null);
      setAmount(String(membership.balance));
      setMethod('BANK_TRANSFER');
      setDescription('');
    }
  }, [membership]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!membership) return;
    const parsed = Number(amount);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setError('El monto debe ser mayor que cero');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payment = await paymentService.register({
        type: 'MEMBERSHIP',
        membershipId: membership.id,
        amount: parsed,
        method,
        description: description.trim() || null,
      });
      onSuccess(payment);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={membership !== null}
      title={membership ? `Registrar pago — ${membership.studentFullName}` : 'Registrar pago'}
      onClose={onClose}
    >
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}
      {membership && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            Plan: <strong>{membership.planNameSnapshot}</strong> · Saldo pendiente:{' '}
            <strong>{formatCLP(membership.balance)}</strong> (se permiten abonos parciales).
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Monto recibido (CLP) *</label>
              <input
                type="number"
                min={1}
                max={membership.balance}
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Método de pago *</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="BANK_TRANSFER">Transferencia</option>
                <option value="CASH">Efectivo</option>
                <option value="CARD">Tarjeta</option>
                <option value="OTHER">Otro</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Descripción (opcional)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Transferencia recibida en cuenta del dueño"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Registrando...' : 'Registrar pago'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
