import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, Pencil, Phone } from 'lucide-react';
import type { MembershipStatus, PaymentStatus, StudentStatus } from '../../types/api';
import { studentService, type StudentPayload } from '../../services/studentService';
import { getErrorMessage } from '../../services/api';
import {
  MEMBERSHIP_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  STUDENT_STATUS_LABELS,
  formatCLP,
  formatDate,
  formatDateTime,
} from '../../utils/format';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';
import { StudentFormModal } from './StudentFormModal';

type DetailTab = 'memberships' | 'payments' | 'attendances';

const STUDENT_TONE: Record<StudentStatus, BadgeTone> = {
  ACTIVE: 'emerald',
  INACTIVE: 'slate',
  SUSPENDED: 'rose',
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
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<DetailTab>('memberships');
  const [paymentsPage, setPaymentsPage] = useState(0);
  const [attendancesPage, setAttendancesPage] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const studentQuery = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => studentService.findById(studentId),
    enabled: Number.isFinite(studentId) && studentId > 0,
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

  const updateMutation = useMutation({
    mutationFn: (payload: StudentPayload) => studentService.update(studentId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student', studentId] });
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      setFeedback({ tone: 'success', message: 'Ficha del alumno actualizada.' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: StudentStatus) => studentService.changeStatus(studentId, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['student', studentId] });
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      setFeedback({
        tone: 'success',
        message: `Estado actualizado a ${STUDENT_STATUS_LABELS[updated.status]}.`,
      });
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al listado
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={student.status}
            disabled={statusMutation.isPending}
            onChange={(e) => statusMutation.mutate(e.target.value as StudentStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ACTIVE">Estado: Activo</option>
            <option value="INACTIVE">Estado: Inactivo</option>
            <option value="SUSPENDED">Estado: Suspendido</option>
          </select>
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" /> Editar ficha
          </Button>
        </div>
      </div>

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      {/* Tarjeta principal del alumno */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">
                {student.firstName} {student.lastName}
              </h1>
              <Badge tone={STUDENT_TONE[student.status]}>
                {STUDENT_STATUS_LABELS[student.status]}
              </Badge>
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
        </div>
      </Card>

      {/* Pestañas de historial */}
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

      {/* Contenido de pestaña */}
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
                        <td className="px-4 py-3 font-semibold text-slate-900">{formatCLP(p.amount)}</td>
                        <td className="px-4 py-3">
                          <Badge tone={PAYMENT_TONE[p.status]}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{p.registeredByName}</td>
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
        onSave={async (payload) => {
          await updateMutation.mutateAsync(payload);
        }}
      />
    </div>
  );
}
