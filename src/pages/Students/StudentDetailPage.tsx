import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  CalendarCheck2,
  CreditCard,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
} from 'lucide-react';
import type { Membership, MembershipStatus, Payment, PaymentStatus, StudentStatus } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import { studentService, type StudentPayload } from '../../services/studentService';
import { planService } from '../../services/planService';
import { membershipService } from '../../services/membershipService';
import { attendanceService } from '../../services/attendanceService';
import { getErrorMessage } from '../../services/api';
import {
  MEMBERSHIP_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  STUDENT_STATUS_LABELS,
  buildStudentWhatsAppUrl,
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
import { StudentFormModal } from './StudentFormModal';
import { StudentMembershipModal, StudentQuickPayModal } from './StudentActionModals';
import { VoidPaymentModal } from '../Payments/PaymentsPage';

type DetailTab = 'memberships' | 'payments' | 'attendances';

const STATUS_PILL_CLASSES: Record<StudentStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  INACTIVE: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  SUSPENDED: 'bg-rose-50 text-rose-800 ring-rose-600/20',
};

const MEMBERSHIP_TONE: Record<MembershipStatus, BadgeTone> = {
  ACTIVE: 'emerald',
  EXPIRED: 'rose',
  CANCELLED: 'slate',
};

const PAYMENT_TONE: Record<PaymentStatus, BadgeTone> = {
  VALID: 'emerald',
  VOIDED: 'rose',
};

export function StudentDetailPage() {
  const { id } = useParams();
  const studentId = Number(id);
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<DetailTab>('memberships');
  const [paymentsPage, setPaymentsPage] = useState(0);
  const [attendancesPage, setAttendancesPage] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [membershipModalMode, setMembershipModalMode] = useState<'contract' | 'renew' | null>(null);
  const [payMembership, setPayMembership] = useState<Membership | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Membership | null>(null);
  const [voidTarget, setVoidTarget] = useState<Payment | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const studentQuery = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => studentService.findById(studentId),
    enabled: Number.isFinite(studentId) && studentId > 0,
  });

  const activePlansQuery = useQuery({
    queryKey: ['membership-plans', true],
    queryFn: () => planService.findMembershipPlans(true),
  });

  const membershipsQuery = useQuery({
    queryKey: ['student', studentId, 'memberships'],
    queryFn: () => studentService.findMemberships(studentId),
    enabled: tab === 'memberships' && Number.isFinite(studentId) && studentId > 0,
  });

  const paymentsQuery = useQuery({
    queryKey: ['student', studentId, 'payments', paymentsPage],
    queryFn: () => studentService.findPayments(studentId, paymentsPage, 10),
    enabled: tab === 'payments' && Number.isFinite(studentId) && studentId > 0,
  });

  const attendancesQuery = useQuery({
    queryKey: ['student', studentId, 'attendances', attendancesPage],
    queryFn: () => studentService.findAttendances(studentId, attendancesPage, 10),
    enabled: tab === 'attendances' && Number.isFinite(studentId) && studentId > 0,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['student', studentId] });
    void queryClient.invalidateQueries({ queryKey: ['students'] });
    void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    void queryClient.invalidateQueries({ queryKey: ['payments'] });
    void queryClient.invalidateQueries({ queryKey: ['attendances'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload: StudentPayload) => studentService.update(studentId, payload),
    onSuccess: () => {
      invalidateAll();
      setFeedback({ tone: 'success', message: 'Ficha del alumno actualizada.' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: StudentStatus) => studentService.changeStatus(studentId, status),
    onSuccess: (updated) => {
      invalidateAll();
      setFeedback({
        tone: 'success',
        message: `Estado actualizado a ${STUDENT_STATUS_LABELS[updated.status]}.`,
      });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  const attendanceMutation = useMutation({
    mutationFn: () => attendanceService.register({ studentId }),
    onSuccess: () => {
      invalidateAll();
      setFeedback({ tone: 'success', message: 'Asistencia de hoy registrada.' });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  const cancelMutation = useMutation({
    mutationFn: (membershipId: number) => membershipService.cancel(membershipId),
    onSuccess: (cancelled) => {
      invalidateAll();
      setCancelTarget(null);
      setFeedback({ tone: 'success', message: `Membresía #${cancelled.id} cancelada.` });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  if (studentQuery.isLoading) return <LoadingState label="Cargando ficha del alumno..." />;
  if (studentQuery.error || !studentQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/students" className="inline-flex items-center gap-1.5 text-sm text-emerald-700 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Volver a alumnos
        </Link>
        <FeedbackBanner tone="error" message={getErrorMessage(studentQuery.error, 'Alumno no encontrado')} />
      </div>
    );
  }

  const student = studentQuery.data;
  const latest = student.latestMembership;
  const whatsappUrl = buildStudentWhatsAppUrl(student);

  // Construye un objeto Student apuntando a la membresía específica elegida para pagar
  const studentForSpecificPay = payMembership
    ? {
        ...student,
        latestMembership: {
          id: payMembership.id,
          planId: payMembership.planId,
          planNameSnapshot: payMembership.planNameSnapshot,
          startDate: payMembership.startDate,
          endDate: payMembership.endDate,
          price: payMembership.price,
          paidAmount: payMembership.paidAmount,
          balance: payMembership.balance,
          status: payMembership.status,
          expiringSoon: false,
        },
      }
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al listado
        </Link>
        <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
          <Pencil className="h-3.5 w-3.5" /> Editar ficha
        </Button>
      </div>

      {feedback && (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Tarjeta principal del alumno */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">
                {student.firstName} {student.lastName}
              </h1>
              <select
                aria-label="Cambiar estado del alumno"
                value={student.status}
                disabled={statusMutation.isPending}
                onChange={(e) => statusMutation.mutate(e.target.value as StudentStatus)}
                className={`cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_PILL_CLASSES[student.status]}`}
              >
                <option value="ACTIVE">Activo</option>
                <option value="INACTIVE">Inactivo</option>
                <option value="SUSPENDED">Suspendido</option>
              </select>
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-slate-400" /> {student.phone}
              </span>
              {student.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-slate-400" /> {student.email}
                </span>
              )}
              <span>Inscrito el {formatDate(student.registrationDate)}</span>
            </div>
            {student.notes && (
              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <strong>Observaciones:</strong> {student.notes}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {latest && latest.balance > 0 && (
              <Button
                size="sm"
                onClick={() =>
                  setPayMembership({
                    ...latest,
                    studentId: student.id,
                    studentFullName: `${student.firstName} ${student.lastName}`,
                    durationDays: 0,
                    createdById: 0,
                    createdByName: '',
                    createdAt: '',
                    updatedAt: '',
                  })
                }
              >
                <CreditCard className="h-3.5 w-3.5" />
                Pagar ({formatCLP(latest.balance)})
              </Button>
            )}
            {student.status === 'ACTIVE' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMembershipModalMode(latest ? 'renew' : 'contract')}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {latest ? 'Renovar membresía' : 'Contratar membresía'}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              disabled={attendanceMutation.isPending}
              onClick={() => attendanceMutation.mutate()}
            >
              <CalendarCheck2 className="h-3.5 w-3.5" />
              Marcar asistencia
            </Button>
            {whatsappUrl && (
              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                  WhatsApp
                </Button>
              </a>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase text-slate-500">Membresía actual</p>
            {latest ? (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-slate-900">{latest.planNameSnapshot}</span>
                {latest.price === 0 && <Badge tone="sky">Becado</Badge>}
                <Badge tone={latest.expiringSoon ? 'amber' : MEMBERSHIP_TONE[latest.status]}>
                  {latest.expiringSoon ? 'Por vencer' : MEMBERSHIP_STATUS_LABELS[latest.status]}
                </Badge>
                <span className="text-xs text-slate-500">
                  ({formatDate(latest.startDate)} – {formatDate(latest.endDate)})
                </span>
              </div>
            ) : (
              <p className="mt-1 text-sm italic text-slate-500">Sin membresía contratada</p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase text-slate-500">Saldo pendiente total</p>
            <p
              className={`mt-1 text-lg font-bold ${
                student.totalPendingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {student.totalPendingBalance > 0
                ? formatCLP(student.totalPendingBalance)
                : '$0 (Al día)'}
            </p>
          </div>
        </div>
      </Card>

      {/* Pestañas */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6">
          {(
            [
              ['memberships', 'Membresías'],
              ['payments', 'Pagos'],
              ['attendances', 'Asistencias'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`border-b-2 pb-3 text-sm font-medium transition ${
                tab === key
                  ? 'border-emerald-700 text-emerald-800'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'memberships' && (
        <Card className="overflow-hidden">
          {membershipsQuery.isLoading ? (
            <LoadingState />
          ) : !membershipsQuery.data || membershipsQuery.data.length === 0 ? (
            <EmptyState title="Sin membresías registradas" description="Este alumno aún no tiene contratos históricos." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Vigencia</th>
                    <th className="px-4 py-3">Acordado</th>
                    <th className="px-4 py-3">Pagado</th>
                    <th className="px-4 py-3">Saldo</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {membershipsQuery.data.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {m.planNameSnapshot}
                        {m.price === 0 && (
                          <span className="ml-2">
                            <Badge tone="sky">Becado</Badge>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDate(m.startDate)} – {formatDate(m.endDate)} ({m.durationDays}d)
                      </td>
                      <td className="px-4 py-3">{formatCLP(m.price)}</td>
                      <td className="px-4 py-3 text-emerald-700">{formatCLP(m.paidAmount)}</td>
                      <td className={`px-4 py-3 font-medium ${m.balance > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
                        {formatCLP(m.balance)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={MEMBERSHIP_TONE[m.status]}>
                          {MEMBERSHIP_STATUS_LABELS[m.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {m.status !== 'CANCELLED' && m.balance > 0 && (
                            <Button variant="secondary" size="sm" onClick={() => setPayMembership(m)}>
                              <CreditCard className="h-3.5 w-3.5 text-emerald-700" />
                              Pagar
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
          )}
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="overflow-hidden">
          {paymentsQuery.isLoading ? (
            <LoadingState />
          ) : !paymentsQuery.data || paymentsQuery.data.content.length === 0 ? (
            <EmptyState title="Sin pagos registrados" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Concepto</th>
                      <th className="px-4 py-3">Método</th>
                      <th className="px-4 py-3">Monto</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3">Registrado por</th>
                      {isOwner && <th className="px-4 py-3 text-right">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paymentsQuery.data.content.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 text-slate-600">{formatDateTime(p.paidAt)}</td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-slate-900">{PAYMENT_TYPE_LABELS[p.type]}</span>
                          {p.description && <p className="text-xs text-slate-500">{p.description}</p>}
                          {p.voidReason && (
                            <p className="text-xs text-rose-600">Motivo anulación: {p.voidReason}</p>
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
                          <Badge tone={PAYMENT_TONE[p.status]}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{p.registeredByName}</td>
                        {isOwner && (
                          <td className="px-4 py-3 text-right">
                            {p.status === 'VALID' && (
                              <Button variant="ghost" size="sm" onClick={() => setVoidTarget(p)}>
                                <Ban className="h-3.5 w-3.5 text-rose-600" />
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
              <Pagination page={paymentsQuery.data.page} onPageChange={setPaymentsPage} />
            </>
          )}
        </Card>
      )}

      {tab === 'attendances' && (
        <div className="space-y-3">
          <FeedbackBanner
            tone="info"
            message="Las asistencias son opcionales y parciales; no determinan pagos ni vigencia de membresías."
          />
          <Card className="overflow-hidden">
            {attendancesQuery.isLoading ? (
              <LoadingState />
            ) : !attendancesQuery.data || attendancesQuery.data.content.length === 0 ? (
              <EmptyState title="Sin asistencias registradas" />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Fecha y hora</th>
                        <th className="px-4 py-3">Registrada por</th>
                        <th className="px-4 py-3">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendancesQuery.data.content.map((a) => (
                        <tr key={a.id}>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {formatDateTime(a.attendedAt)}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{a.registeredByName}</td>
                          <td className="px-4 py-3 text-slate-500">{a.notes ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={attendancesQuery.data.page} onPageChange={setAttendancesPage} />
              </>
            )}
          </Card>
        </div>
      )}

      <StudentFormModal
        open={editOpen}
        student={student}
        onClose={() => setEditOpen(false)}
        onSave={async (payload) => updateMutation.mutateAsync(payload)}
      />

      <StudentMembershipModal
        student={membershipModalMode ? student : null}
        mode={membershipModalMode ?? 'contract'}
        plans={activePlansQuery.data ?? []}
        onClose={() => setMembershipModalMode(null)}
        onSuccess={(msg) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: msg });
        }}
      />

      <StudentQuickPayModal
        student={studentForSpecificPay}
        onClose={() => setPayMembership(null)}
        onSuccess={(msg) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: msg });
        }}
      />

      <Modal
        open={cancelTarget !== null}
        title="Cancelar membresía"
        onClose={() => setCancelTarget(null)}
      >
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              ¿Confirmas cancelar <strong>{cancelTarget.planNameSnapshot}</strong> ({formatDate(cancelTarget.startDate)} –{' '}
              {formatDate(cancelTarget.endDate)})? Se conservará en el historial sin borrar pagos.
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
                {cancelMutation.isPending ? 'Cancelando...' : 'Sí, cancelar'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <VoidPaymentModal
        payment={voidTarget}
        onClose={() => setVoidTarget(null)}
        onSuccess={(voided) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: `Pago #${voided.id} anulado correctamente.` });
        }}
      />
    </div>
  );
}
