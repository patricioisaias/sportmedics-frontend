import { useEffect, useMemo, useState } from 'react';
import type { MembershipPlan, PaymentMethod, Student } from '../../types/api';
import { membershipService } from '../../services/membershipService';
import { paymentService } from '../../services/paymentService';
import { getErrorMessage } from '../../services/api';
import { formatCLP, formatDate, todayIso } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FeedbackBanner } from '../../components/ui/FeedbackBanner';

type PricingMode = 'catalog' | 'discount' | 'scholarship';

function computeInclusiveEndDate(startDateIso: string, durationDays: number): string {
  const [y, m, d] = startDateIso.split('-').map(Number);
  if (!y || !m || !d || durationDays <= 0) return '—';
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + durationDays - 1);
  return dt.toISOString().slice(0, 10);
}

export function StudentMembershipModal({
  student,
  mode,
  plans,
  onClose,
  onSuccess,
}: {
  student: Student | null;
  mode: 'contract' | 'renew';
  plans: MembershipPlan[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>('catalog');
  const [discountPrice, setDiscountPrice] = useState('');
  const [payNow, setPayNow] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedPlan = useMemo(
    () => plans.find((p) => String(p.id) === planId) ?? null,
    [plans, planId],
  );

  const effectivePrice = useMemo(() => {
    if (pricingMode === 'scholarship') return 0;
    if (pricingMode === 'discount') {
      const parsed = Number(discountPrice);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    return selectedPlan?.price ?? 0;
  }, [pricingMode, discountPrice, selectedPlan]);

  useEffect(() => {
    if (!student) return;
    setError(null);
    const defaultPlanId =
      mode === 'renew' && student.latestMembership
        ? String(student.latestMembership.planId)
        : plans[0]?.id
          ? String(plans[0].id)
          : '';
    setPlanId(defaultPlanId);
    setStartDate(mode === 'contract' ? todayIso() : '');
    setPricingMode('catalog');
    setDiscountPrice('');
    setPayNow(false);
    setPayMethod('BANK_TRANSFER');
    const matched = plans.find((p) => String(p.id) === defaultPlanId);
    setPayAmount(matched ? String(matched.price) : '');
  }, [student, mode, plans]);

  useEffect(() => {
    if (pricingMode === 'scholarship') {
      setPayNow(false);
      setPayAmount('0');
    } else if (effectivePrice > 0) {
      setPayAmount(String(effectivePrice));
    }
  }, [effectivePrice, pricingMode]);

  const previewEndDate =
    mode === 'contract' && selectedPlan && startDate
      ? computeInclusiveEndDate(startDate, selectedPlan.durationDays)
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    setError(null);

    if (!planId) {
      setError('Selecciona un plan activo');
      return;
    }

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
      const created =
        mode === 'renew' && student.latestMembership
          ? await membershipService.renew(student.latestMembership.id, {
              planId: Number(planId),
              startDate: startDate || null,
              agreedPrice,
            })
          : await membershipService.create({
              studentId: student.id,
              planId: Number(planId),
              startDate: startDate || todayIso(),
              agreedPrice,
            });

      let msg =
        mode === 'renew'
          ? `Membresía renovada para ${student.firstName} ${student.lastName} (${formatDate(created.startDate)} al ${formatDate(created.endDate)}).`
          : `Membresía contratada para ${student.firstName} ${student.lastName} (${formatDate(created.startDate)} al ${formatDate(created.endDate)}).`;

      if (payNow && created.price > 0) {
        const parsedPay = Number(payAmount);
        if (!Number.isNaN(parsedPay) && parsedPay > 0) {
          await paymentService.register({
            type: 'MEMBERSHIP',
            membershipId: created.id,
            amount: parsedPay,
            method: payMethod,
            description: mode === 'renew' ? 'Pago en renovación' : 'Pago inicial',
          });
          msg += ` Pago de ${formatCLP(parsedPay)} registrado.`;
        }
      }

      onSuccess(msg);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={student !== null}
      title={
        student
          ? `${mode === 'renew' ? 'Renovar' : 'Contratar'} membresía — ${student.firstName} ${student.lastName}`
          : 'Membresía'
      }
      onClose={onClose}
    >
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}

      {student && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'renew' && student.latestMembership && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              Plan anterior: <strong>{student.latestMembership.planNameSnapshot}</strong> (vence el{' '}
              <strong>{formatDate(student.latestMembership.endDate)}</strong>). Si dejas la fecha vacía,
              continúa automáticamente al día siguiente si está vigente, o desde hoy si ya venció.
            </div>
          )}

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
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {mode === 'renew' ? 'Fecha de inicio personalizada (opcional)' : 'Fecha de inicio *'}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {previewEndDate && (
              <p className="mt-1 text-xs text-slate-500">
                Vencimiento inclusivo: <strong>{formatDate(previewEndDate)}</strong>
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
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPricingMode(m)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium ${
                    pricingMode === m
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
                placeholder="Precio acordado CLP (ej. 18000)"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            )}
          </div>

          {pricingMode !== 'scholarship' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={payNow}
                  onChange={(e) => setPayNow(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                Registrar pago ahora mismo (opcional)
              </label>

              {payNow && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Monto recibido (CLP)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={effectivePrice > 0 ? effectivePrice : undefined}
                      step="any"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">Método</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="BANK_TRANSFER">Transferencia</option>
                      <option value="CASH">Efectivo</option>
                      <option value="CARD">Tarjeta</option>
                      <option value="OTHER">Otro</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Guardando...' : mode === 'renew' ? 'Confirmar renovación' : 'Contratar'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function StudentQuickPayModal({
  student,
  onClose,
  onSuccess,
}: {
  student: Student | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const targetMembership = student?.latestMembership ?? null;

  useEffect(() => {
    if (student && targetMembership) {
      setError(null);
      setAmount(String(targetMembership.balance > 0 ? targetMembership.balance : student.totalPendingBalance));
      setMethod('BANK_TRANSFER');
      setDescription('');
    }
  }, [student, targetMembership]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !targetMembership) return;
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
        membershipId: targetMembership.id,
        amount: parsed,
        method,
        description: description.trim() || null,
      });
      onSuccess(`Pago de ${formatCLP(payment.amount)} registrado para ${student.firstName} ${student.lastName}.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={student !== null && targetMembership !== null}
      title={student ? `Registrar pago — ${student.firstName} ${student.lastName}` : 'Registrar pago'}
      onClose={onClose}
    >
      {error && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={error} />
        </div>
      )}
      {student && targetMembership && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            Plan: <strong>{targetMembership.planNameSnapshot}</strong> · Saldo pendiente de esta membresía:{' '}
            <strong>{formatCLP(targetMembership.balance)}</strong> (admite abonos parciales).
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Monto recibido (CLP) *</label>
              <input
                type="number"
                min={1}
                max={targetMembership.balance}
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
            <label className="mb-1 block text-xs font-medium text-slate-700">Nota (opcional)</label>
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
