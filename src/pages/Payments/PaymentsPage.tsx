import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Download, Plus } from 'lucide-react';
import type {
  Membership,
  Payment,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
} from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import { paymentService } from '../../services/paymentService';
import { membershipService } from '../../services/membershipService';
import { getErrorMessage } from '../../services/api';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  formatCLP,
  formatDate,
  formatDateTime,
} from '../../utils/format';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';

const STATUS_TONE: Record<PaymentStatus, BadgeTone> = {
  VALID: 'emerald',
  VOIDED: 'rose',
};

export function PaymentsPage() {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [typeFilter, setTypeFilter] = useState<PaymentType | ''>('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | ''>('');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<Payment | null>(null);
  const [exporting, setExporting] = useState(false);

  const paymentsQuery = useQuery({
    queryKey: ['payments', typeFilter, statusFilter, methodFilter, fromDate, toDate, page],
    queryFn: () =>
      paymentService.findAll({
        type: typeFilter,
        status: statusFilter,
        method: methodFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        size: 15,
      }),
  });

  const membershipsQuery = useQuery({
    queryKey: ['memberships', 'for-payment'],
    queryFn: () => membershipService.findAll({ page: 0, size: 200 }),
    enabled: registerOpen,
  });

  const payableMemberships = (membershipsQuery.data?.content ?? []).filter(
    (m) => m.status !== 'CANCELLED' && m.balance > 0,
  );

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['payments'] });
    void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['student'] });
  };

  const handleExportExcel = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      await paymentService.exportExcel({
        type: typeFilter,
        status: statusFilter,
        method: methodFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err) });
    } finally {
      setExporting(false);
    }
  };

  const data = paymentsQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pagos</h1>
          <p className="text-sm text-slate-500">
            Registro de ingresos recibidos (mensualidades y pases diarios) con anulación trazable sin borrado físico
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwner && (
            <Button variant="secondary" size="sm" onClick={() => void handleExportExcel()} disabled={exporting}>
              <Download className="h-4 w-4" />
              {exporting ? 'Generando...' : 'Exportar Excel (.xlsx)'}
            </Button>
          )}
          <Link to="/daily-passes">
            <Button variant="secondary" size="sm">
              Vender pase diario
            </Button>
          </Link>
          <Button onClick={() => setRegisterOpen(true)}>
            <Plus className="h-4 w-4" />
            Registrar pago de membresía
          </Button>
        </div>
      </div>

      {feedback && (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as PaymentType | '');
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">Todos los tipos</option>
            <option value="MEMBERSHIP">Mensualidad</option>
            <option value="DAILY_PASS">Pase diario</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as PaymentStatus | '');
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">Todos los estados</option>
            <option value="VALID">Válidos</option>
            <option value="VOIDED">Anulados</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value as PaymentMethod | '');
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">Todos los métodos</option>
            <option value="BANK_TRANSFER">Transferencia</option>
            <option value="CASH">Efectivo</option>
            <option value="CARD">Tarjeta</option>
            <option value="OTHER">Otro</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(0);
            }}
            aria-label="Fecha desde"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(0);
            }}
            aria-label="Fecha hasta"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          />
        </div>
      </Card>

      {/* Tabla */}
      <Card className="overflow-hidden">
        {paymentsQuery.isLoading ? (
          <LoadingState label="Cargando pagos..." />
        ) : paymentsQuery.error ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(paymentsQuery.error)} />
          </div>
        ) : !data || data.content.length === 0 ? (
          <EmptyState title="No se encontraron pagos con los filtros seleccionados" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Concepto / Alumno</th>
                    <th className="px-4 py-3">Método</th>
                    <th className="px-4 py-3">Monto</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="hidden px-4 py-3 md:table-cell">Registrado por</th>
                    {isOwner && <th className="px-4 py-3 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.content.map((p) => (
                    <tr key={p.id} className={p.status === 'VOIDED' ? 'bg-rose-50/30' : 'hover:bg-slate-50/70'}>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{formatDateTime(p.paidAt)}</div>
                        {p.validOn && (
                          <span className="text-[11px] text-sky-700">Válido el {formatDate(p.validOn)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge tone={p.type === 'MEMBERSHIP' ? 'emerald' : 'sky'}>
                            {PAYMENT_TYPE_LABELS[p.type]}
                          </Badge>
                          {p.studentId && p.studentFullName ? (
                            <Link
                              to={`/students/${p.studentId}`}
                              className="font-medium text-slate-900 hover:text-emerald-700"
                            >
                              {p.studentFullName}
                            </Link>
                          ) : (
                            <span className="text-xs italic text-slate-500">Sin alumno (anónimo)</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {p.membershipPlanName ?? p.dailyPassPlanName}
                          {p.description ? ` · ${p.description}` : ''}
                        </p>
                        {p.voidReason && (
                          <p className="mt-0.5 text-xs text-rose-700">
                            Anulado por {p.voidedByName}: {p.voidReason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{PAYMENT_METHOD_LABELS[p.method]}</td>
                      <td
                        className={`px-4 py-3 font-semibold ${
                          p.status === 'VOIDED' ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {formatCLP(p.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[p.status]}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-slate-500 md:table-cell">
                        {p.registeredByName}
                      </td>
                      {isOwner && (
                        <td className="px-4 py-3 text-right">
                          {p.status === 'VALID' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setVoidTarget(p)}
                              title="Anular pago"
                            >
                              <Ban className="h-4 w-4 text-rose-600" />
                              <span className="text-xs text-rose-700">Anular</span>
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} onPageChange={setPage} />
          </>
        )}
      </Card>

      <RegisterMembershipPaymentModal
        open={registerOpen}
        memberships={payableMemberships}
        loadingMemberships={membershipsQuery.isLoading}
        onClose={() => setRegisterOpen(false)}
        onSuccess={(created) => {
          invalidateAll();
          setFeedback({
            tone: 'success',
            message: `Pago de ${formatCLP(created.amount)} registrado correctamente.`,
          });
        }}
      />

      <VoidPaymentModal
        payment={voidTarget}
        onClose={() => setVoidTarget(null)}
        onSuccess={(voided) => {
          invalidateAll();
          setFeedback({
            tone: 'success',
            message: `Pago #${voided.id} (${formatCLP(voided.amount)}) anulado con trazabilidad.`,
          });
        }}
      />
    </div>
  );
}

function RegisterMembershipPaymentModal({
  open,
  memberships,
  loadingMemberships,
  onClose,
  onSuccess,
}: {
  open: boolean;
  memberships: Membership[];
  loadingMemberships: boolean;
  onClose: () => void;
  onSuccess: (payment: Payment) => void;
}) {
  const [membershipId, setMembershipId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selected = memberships.find((m) => String(m.id) === membershipId) ?? null;

  useEffect(() => {
    if (open && memberships.length > 0 && !membershipId) {
      setMembershipId(String(memberships[0].id));
      setAmount(String(memberships[0].balance));
    }
    if (!open) {
      setMembershipId('');
      setAmount('');
      setDescription('');
      setError(null);
    }
  }, [open, memberships, membershipId]);

  const handleMembershipChange = (nextId: string) => {
    setMembershipId(nextId);
    const found = memberships.find((m) => String(m.id) === nextId);
    if (found) setAmount(String(found.balance));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) {
      setError('Selecciona una membresía con saldo pendiente');
      return;
    }
    const parsed = Number(amount);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setError('El monto debe ser mayor que cero');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const created = await paymentService.register({
        type: 'MEMBERSHIP',
        membershipId: selected.id,
        amount: parsed,
        method,
        description: description.trim() || null,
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
    <Modal open={open} title="Registrar pago de membresía" onClose={onClose}>
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}

      {loadingMemberships ? (
        <LoadingState label="Cargando membresías con saldo..." />
      ) : memberships.length === 0 ? (
        <EmptyState
          title="No hay membresías con saldo pendiente"
          description="Todas las membresías activas/vencidas están pagadas o becadas."
        />
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Membresía con saldo pendiente *
            </label>
            <select
              value={membershipId}
              onChange={(e) => handleMembershipChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {memberships.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.studentFullName} — {m.planNameSnapshot} (Saldo: {formatCLP(m.balance)})
                </option>
              ))}
            </select>
          </div>

          {selected && (
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Precio acordado: <strong>{formatCLP(selected.price)}</strong> · Pagado:{' '}
              <strong>{formatCLP(selected.paidAmount)}</strong> · Saldo pendiente:{' '}
              <strong className="text-amber-700">{formatCLP(selected.balance)}</strong>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Monto recibido (CLP) *</label>
              <input
                type="number"
                min={1}
                max={selected?.balance}
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Método *</label>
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
              placeholder="Ej. Transferencia recibida hoy"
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

export function VoidPaymentModal({
  payment,
  onClose,
  onSuccess,
}: {
  payment: Payment | null;
  onClose: () => void;
  onSuccess: (voided: Payment) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, voidReason }: { id: number; voidReason: string }) =>
      paymentService.voidPayment(id, voidReason),
    onSuccess: (voided) => {
      onSuccess(voided);
      setReason('');
      setError(null);
      onClose();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  useEffect(() => {
    if (payment) {
      setReason('');
      setError(null);
    }
  }, [payment]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payment) return;
    if (!reason.trim()) {
      setError('Debes indicar el motivo de la anulación');
      return;
    }
    mutation.mutate({ id: payment.id, voidReason: reason.trim() });
  };

  return (
    <Modal open={payment !== null} title="Anular pago" onClose={onClose}>
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}
      {payment && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Vas a anular el pago <strong>#{payment.id}</strong> por{' '}
            <strong>{formatCLP(payment.amount)}</strong>. El registro no se eliminará físicamente, dejará de
            contar como ingreso y (si correspondía a una membresía) restaurará el saldo pendiente.
          </p>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Motivo de anulación *</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej. Transferencia duplicada / monto digitado incorrectamente"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={mutation.isPending}>
              {mutation.isPending ? 'Anulando...' : 'Confirmar anulación'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
