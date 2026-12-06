import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Ticket } from 'lucide-react';
import type { Payment, PaymentMethod } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import { planService } from '../../services/planService';
import { studentService } from '../../services/studentService';
import { paymentService } from '../../services/paymentService';
import { getErrorMessage } from '../../services/api';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatCLP,
  formatDate,
  formatDateTime,
  todayIso,
} from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';
import { VoidPaymentModal } from '../Payments/PaymentsPage';

export function DailyPassesPage() {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [planId, setPlanId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [validOn, setValidOn] = useState(todayIso);
  const [studentId, setStudentId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [page, setPage] = useState(0);
  const [voidTarget, setVoidTarget] = useState<Payment | null>(null);

  const plansQuery = useQuery({
    queryKey: ['daily-pass-plans', true],
    queryFn: () => planService.findDailyPassPlans(true),
  });

  const studentsQuery = useQuery({
    queryKey: ['students', 'all-for-pass'],
    queryFn: () => studentService.findAll({ page: 0, size: 200 }),
  });

  const salesQuery = useQuery({
    queryKey: ['payments', 'DAILY_PASS', page],
    queryFn: () => paymentService.findAll({ type: 'DAILY_PASS', page, size: 15 }),
  });

  useEffect(() => {
    const plans = plansQuery.data;
    if (plans && plans.length > 0 && !planId) {
      setPlanId(String(plans[0].id));
      setAmount(String(plans[0].price));
    }
  }, [plansQuery.data, planId]);

  const handlePlanChange = (nextPlanId: string) => {
    setPlanId(nextPlanId);
    const found = plansQuery.data?.find((p) => String(p.id) === nextPlanId);
    if (found) setAmount(String(found.price));
  };

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['payments'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['student'] });
  };

  const handleSell = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!planId) {
      setFeedback({ tone: 'error', message: 'Selecciona un plan de pase diario activo' });
      return;
    }
    const parsedAmount = amount.trim() ? Number(amount) : null;
    if (parsedAmount !== null && (Number.isNaN(parsedAmount) || parsedAmount <= 0)) {
      setFeedback({ tone: 'error', message: 'El monto debe ser mayor que cero' });
      return;
    }

    setSubmitting(true);
    try {
      const created = await paymentService.register({
        type: 'DAILY_PASS',
        dailyPassPlanId: Number(planId),
        studentId: studentId ? Number(studentId) : null,
        amount: parsedAmount,
        method,
        validOn: validOn || todayIso(),
        description: description.trim() || null,
      });
      invalidateAll();
      setStudentId('');
      setDescription('');
      setValidOn(todayIso());
      setFeedback({
        tone: 'success',
        message: `Pase diario vendido por ${formatCLP(created.amount)} (válido el ${formatDate(created.validOn)}).`,
      });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const sales = salesQuery.data;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pases diarios</h1>
        <p className="text-sm text-slate-500">
          Venta rápida con o sin ficha permanente de alumno. No genera asistencia automáticamente.
        </p>
      </div>

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      {/* Formulario rápido de venta */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Ticket className="h-5 w-5 text-emerald-700" />
          <h2 className="text-sm font-semibold text-slate-900">Registrar venta de pase diario</h2>
        </div>

        {plansQuery.isLoading ? (
          <LoadingState label="Cargando catálogo de pases diarios..." />
        ) : !plansQuery.data || plansQuery.data.length === 0 ? (
          <FeedbackBanner
            tone="warning"
            message="No hay planes de pases diarios activos. Un usuario OWNER debe crear uno en Planes."
          />
        ) : (
          <form onSubmit={(e) => void handleSell(e)} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo de pase *</label>
              <select
                value={planId}
                onChange={(e) => handlePlanChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {plansQuery.data.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatCLP(p.price)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Monto cobrado (CLP) *</label>
              <input
                type="number"
                min={1}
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
                <option value="CASH">Efectivo</option>
                <option value="BANK_TRANSFER">Transferencia</option>
                <option value="CARD">Tarjeta</option>
                <option value="OTHER">Otro</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Válido para fecha *</label>
              <input
                type="date"
                value={validOn}
                onChange={(e) => setValidOn(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Alumno (opcional)</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Sin ficha de alumno (venta anónima)</option>
                {(studentsQuery.data?.content ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.phone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Nota (opcional)</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Visita recomendada"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Registrando...' : 'Registrar venta de pase diario'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Historial de ventas de pases diarios */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Ventas recientes de pases diarios</h2>
        </div>

        {salesQuery.isLoading ? (
          <LoadingState />
        ) : !sales || sales.content.length === 0 ? (
          <EmptyState title="Aún no hay ventas de pases diarios" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Fecha pago</th>
                    <th className="px-4 py-3">Válido para</th>
                    <th className="px-4 py-3">Producto / Cliente</th>
                    <th className="px-4 py-3">Método</th>
                    <th className="px-4 py-3">Cobrado</th>
                    <th className="px-4 py-3">Estado</th>
                    {isOwner && <th className="px-4 py-3 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.content.map((p) => (
                    <tr key={p.id} className={p.status === 'VOIDED' ? 'bg-rose-50/30' : 'hover:bg-slate-50/70'}>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(p.paidAt)}</td>
                      <td className="px-4 py-3 font-medium text-sky-800">{formatDate(p.validOn)}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{p.dailyPassPlanName}</p>
                        <p className="text-xs text-slate-500">
                          {p.studentId && p.studentFullName ? (
                            <Link to={`/students/${p.studentId}`} className="hover:text-emerald-700">
                              {p.studentFullName}
                            </Link>
                          ) : (
                            <span className="italic">Venta anónima</span>
                          )}
                          {p.description ? ` · ${p.description}` : ''}
                        </p>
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
                        <Badge tone={p.status === 'VALID' ? 'emerald' : 'rose'}>
                          {PAYMENT_STATUS_LABELS[p.status]}
                        </Badge>
                      </td>
                      {isOwner && (
                        <td className="px-4 py-3 text-right">
                          {p.status === 'VALID' && (
                            <Button variant="ghost" size="sm" onClick={() => setVoidTarget(p)}>
                              <Ban className="h-4 w-4 text-rose-600" />
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={sales.page} onPageChange={setPage} />
          </>
        )}
      </Card>

      <VoidPaymentModal
        payment={voidTarget}
        onClose={() => setVoidTarget(null)}
        onSuccess={(voided) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: `Pase diario #${voided.id} anulado correctamente.` });
        }}
      />
    </div>
  );
}
