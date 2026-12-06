import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { MembershipPlan, PaymentMethod, Student } from '../../types/api';
import type { StudentPayload } from '../../services/studentService';
import { membershipService } from '../../services/membershipService';
import { paymentService } from '../../services/paymentService';
import { getErrorMessage } from '../../services/api';
import { formatCLP, formatDate, todayIso } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FeedbackBanner } from '../../components/ui/FeedbackBanner';

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
  lastName: z.string().trim().min(1, 'El apellido es obligatorio').max(80),
  phone: z.string().trim().min(1, 'El teléfono es obligatorio').max(30),
  email: z
    .string()
    .trim()
    .max(150)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Correo electrónico inválido'),
  registrationDate: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

type StudentFormValues = z.infer<typeof studentSchema>;
type PricingMode = 'catalog' | 'discount' | 'scholarship';

function computeInclusiveEndDate(startDateIso: string, durationDays: number): string | null {
  const [y, m, d] = startDateIso.split('-').map(Number);
  if (!y || !m || !d || durationDays <= 0) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + durationDays - 1);
  return dt.toISOString().slice(0, 10);
}

interface StudentFormModalProps {
  open: boolean;
  student: Student | null;
  plans?: MembershipPlan[];
  onClose: () => void;
  onSave: (payload: StudentPayload) => Promise<Student>;
  onQuickOnboardingComplete?: (message: string) => void;
}

export function StudentFormModal({
  open,
  student,
  plans = [],
  onClose,
  onSave,
  onQuickOnboardingComplete,
}: StudentFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const createdStudentRef = useRef<Student | null>(null);

  const [assignMembership, setAssignMembership] = useState(false);
  const [planId, setPlanId] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>('catalog');
  const [discountPrice, setDiscountPrice] = useState('');
  const [registerFirstPayment, setRegisterFirstPayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      registrationDate: todayIso(),
      notes: '',
    },
  });

  const watchedRegDate = watch('registrationDate') || todayIso();

  const selectedPlan = useMemo(
    () => plans.find((p) => String(p.id) === planId) ?? null,
    [plans, planId],
  );

  const effectivePrice = useMemo(() => {
    if (pricingMode === 'scholarship') return 0;
    if (pricingMode === 'discount') {
      const parsed = Number(discountPrice);
      return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
    }
    return selectedPlan?.price ?? 0;
  }, [pricingMode, discountPrice, selectedPlan]);

  const previewEndDate =
    assignMembership && selectedPlan
      ? computeInclusiveEndDate(watchedRegDate, selectedPlan.durationDays)
      : null;

  const parsedFirstPayment = Number(paymentAmount);
  const resultingBalance =
    registerFirstPayment && !Number.isNaN(parsedFirstPayment)
      ? effectivePrice - parsedFirstPayment
      : effectivePrice;

  useEffect(() => {
    if (open) {
      setServerError(null);
      createdStudentRef.current = null;
      reset({
        firstName: student?.firstName ?? '',
        lastName: student?.lastName ?? '',
        phone: student?.phone ?? '',
        email: student?.email ?? '',
        registrationDate: student?.registrationDate ?? todayIso(),
        notes: student?.notes ?? '',
      });
      setAssignMembership(false);
      setPlanId(plans[0]?.id ? String(plans[0].id) : '');
      setPricingMode('catalog');
      setDiscountPrice('');
      setRegisterFirstPayment(false);
      setPaymentAmount(plans[0]?.price ? String(plans[0].price) : '');
      setPaymentMethod('BANK_TRANSFER');
    }
  }, [open, student, plans, reset]);

  const handlePlanChange = (nextId: string) => {
    setPlanId(nextId);
    const found = plans.find((p) => String(p.id) === nextId);
    if (found && pricingMode === 'catalog') {
      setPaymentAmount(String(found.price));
    }
  };

  const handlePricingModeChange = (mode: PricingMode) => {
    setPricingMode(mode);
    if (mode === 'scholarship') {
      setRegisterFirstPayment(false);
      setPaymentAmount('0');
    } else if (mode === 'catalog') {
      setPaymentAmount(selectedPlan ? String(selectedPlan.price) : '');
    } else {
      setPaymentAmount(discountPrice);
    }
  };

  const onSubmit = async (values: StudentFormValues) => {
    setServerError(null);

    // Validación previa de alta rápida antes de persistir el alumno (evita creaciones parciales)
    let agreedPrice: number | null = null;
    if (!student && assignMembership) {
      if (!planId) {
        setServerError('Selecciona un plan activo para contratar la membresía');
        return;
      }
      if (pricingMode === 'scholarship') {
        agreedPrice = 0;
      } else if (pricingMode === 'discount') {
        const parsed = Number(discountPrice);
        if (!discountPrice.trim() || Number.isNaN(parsed) || parsed < 0) {
          setServerError('Ingresa un precio acordado válido (mayor o igual a 0)');
          return;
        }
        agreedPrice = parsed;
      }

      if (registerFirstPayment && effectivePrice > 0) {
        const parsedPay = Number(paymentAmount);
        if (!paymentAmount.trim() || Number.isNaN(parsedPay) || parsedPay <= 0) {
          setServerError('El monto del pago inicial debe ser mayor que cero');
          return;
        }
        if (parsedPay > effectivePrice) {
          setServerError(
            `El pago inicial (${formatCLP(parsedPay)}) no puede superar el precio acordado (${formatCLP(effectivePrice)})`,
          );
          return;
        }
      }
    }

    try {
      const saved =
        createdStudentRef.current ??
        (await onSave({
          firstName: values.firstName,
          lastName: values.lastName,
          phone: values.phone,
          email: values.email.trim() || null,
          registrationDate: values.registrationDate || null,
          notes: values.notes?.trim() || null,
        }));

      if (!student) {
        createdStudentRef.current = saved;
      }

      if (!student && assignMembership && planId) {
        const membership = await membershipService.create({
          studentId: saved.id,
          planId: Number(planId),
          startDate: values.registrationDate || todayIso(),
          agreedPrice,
        });

        let extraMsg = `Alumno ${saved.firstName} ${saved.lastName} creado con plan ${membership.planNameSnapshot}.`;

        if (registerFirstPayment && membership.price > 0) {
          const parsedPay = Number(paymentAmount);
          await paymentService.register({
            type: 'MEMBERSHIP',
            membershipId: membership.id,
            amount: parsedPay,
            method: paymentMethod,
            description: 'Pago inicial de inscripción',
          });
          extraMsg += ` Pago de ${formatCLP(parsedPay)} registrado.`;
        }
        onQuickOnboardingComplete?.(extraMsg);
      }

      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'No se pudo guardar el alumno'));
    }
  };

  return (
    <Modal open={open} title={student ? 'Editar alumno' : 'Nuevo alumno'} onClose={onClose}>
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} onDismiss={() => setServerError(null)} />
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Nombre *</label>
            <input
              {...register('firstName')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.firstName && <p className="mt-1 text-xs text-rose-600">{errors.firstName.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Apellido *</label>
            <input
              {...register('lastName')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.lastName && <p className="mt-1 text-xs text-rose-600">{errors.lastName.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Teléfono *</label>
            <input
              {...register('phone')}
              placeholder="+56912345678"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Fecha de inscripción</label>
            <input
              type="date"
              {...register('registrationDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Correo electrónico (opcional)</label>
          <input
            type="email"
            {...register('email')}
            placeholder="correo@ejemplo.cl"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Observaciones administrativas</label>
          <textarea
            rows={2}
            {...register('notes')}
            placeholder="Ej. Horario habitual, beca, acuerdo de pago..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        {/* Alta rápida */}
        {!student && plans.length > 0 && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-emerald-900">
              <input
                type="checkbox"
                checked={assignMembership}
                onChange={(e) => setAssignMembership(e.target.checked)}
                className="h-4 w-4 rounded border-emerald-400 text-emerald-700"
              />
              Alta rápida: contratar membresía inmediatamente
            </label>

            {assignMembership && (
              <div className="mt-3 space-y-3">
                <div>
                  <select
                    value={planId}
                    onChange={(e) => handlePlanChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.durationDays} días ({formatCLP(p.price)})
                      </option>
                    ))}
                  </select>
                  {previewEndDate && (
                    <p className="mt-1 text-[11px] text-slate-600">
                      Vigencia: <strong>{formatDate(watchedRegDate)}</strong> al{' '}
                      <strong>{formatDate(previewEndDate)}</strong>
                    </p>
                  )}
                </div>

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
                      onClick={() => handlePricingModeChange(m)}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${
                        pricingMode === m
                          ? 'border-emerald-700 bg-white text-emerald-800'
                          : 'border-slate-200 bg-white/60 text-slate-600'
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
                    onChange={(e) => {
                      setDiscountPrice(e.target.value);
                      setPaymentAmount(e.target.value);
                    }}
                    placeholder="Precio acordado CLP (ej. 18000)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                )}

                {pricingMode === 'scholarship' ? (
                  <p className="text-xs text-sky-700">
                    Becado: precio acordado $0 y saldo inicial $0 (no figurará como deudor).
                  </p>
                ) : (
                  <div className="pt-1">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={registerFirstPayment}
                        onChange={(e) => setRegisterFirstPayment(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      Registrar pago inicial ahora
                    </label>
                    {registerFirstPayment && (
                      <>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={1}
                            max={effectivePrice > 0 ? effectivePrice : undefined}
                            step="any"
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            placeholder="Monto CLP"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                          <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                          >
                            <option value="BANK_TRANSFER">Transferencia</option>
                            <option value="CASH">Efectivo</option>
                            <option value="CARD">Tarjeta</option>
                            <option value="OTHER">Otro</option>
                          </select>
                        </div>
                        <p className="mt-1.5 text-[11px] font-medium text-slate-600">
                          {resultingBalance < 0 ? (
                            <span className="text-rose-600">El pago supera el precio acordado.</span>
                          ) : resultingBalance === 0 ? (
                            <span className="text-emerald-700">Quedará al día (saldo $0).</span>
                          ) : (
                            <span className="text-amber-700">
                              Quedará saldo pendiente: {formatCLP(resultingBalance)}
                            </span>
                          )}
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : student ? 'Guardar cambios' : 'Crear alumno'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
