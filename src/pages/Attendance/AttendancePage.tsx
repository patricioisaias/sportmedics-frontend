import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2 } from 'lucide-react';
import { attendanceService } from '../../services/attendanceService';
import { studentService } from '../../services/studentService';
import { getErrorMessage } from '../../services/api';
import { firstDayOfMonthIso, formatDateTime, todayIso } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';

export function AttendancePage() {
  const queryClient = useQueryClient();

  const [studentId, setStudentId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const [fromDate, setFromDate] = useState(firstDayOfMonthIso);
  const [toDate, setToDate] = useState(todayIso);
  const [page, setPage] = useState(0);

  const studentsQuery = useQuery({
    queryKey: ['students', 'all-for-attendance'],
    queryFn: () => studentService.findAll({ page: 0, size: 200 }),
  });

  const attendancesQuery = useQuery({
    queryKey: ['attendances', fromDate, toDate, page],
    queryFn: () =>
      attendanceService.findAll({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        size: 15,
      }),
  });

  useEffect(() => {
    const list = studentsQuery.data?.content;
    if (list && list.length > 0 && !studentId) {
      setStudentId(String(list[0].id));
    }
  }, [studentsQuery.data, studentId]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!studentId) {
      setFeedback({ tone: 'error', message: 'Selecciona un alumno' });
      return;
    }

    setSubmitting(true);
    try {
      const created = await attendanceService.register({
        studentId: Number(studentId),
        notes: notes.trim() || null,
      });
      void queryClient.invalidateQueries({ queryKey: ['attendances'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['student'] });
      setNotes('');
      setFeedback({
        tone: 'success',
        message: `Asistencia registrada para ${created.studentFullName}.`,
      });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const data = attendancesQuery.data;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Asistencia opcional</h1>
        <p className="text-sm text-slate-500">
          Registro manual y complementario de visitas de alumnos conocidos
        </p>
      </div>

      <FeedbackBanner
        tone="info"
        message="Registro parcial y opcional: no determina pagos ni vigencia de membresías, ni representa el total real de personas que ingresan al gimnasio."
      />

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      {/* Formulario rápido */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <CalendarCheck2 className="h-5 w-5 text-emerald-700" />
          <h2 className="text-sm font-semibold text-slate-900">Registrar visita</h2>
        </div>

        <form onSubmit={(e) => void handleRegister(e)} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Alumno *</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(studentsQuery.data?.content ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.phone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Observación (opcional)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Horario mañana"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end">
            <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
              {submitting ? 'Registrando...' : 'Registrar visita ahora'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Filtros por período */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Desde</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Hasta</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const t = todayIso();
              setFromDate(t);
              setToDate(t);
              setPage(0);
            }}
          >
            Hoy
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setFromDate(firstDayOfMonthIso());
              setToDate(todayIso());
              setPage(0);
            }}
          >
            Mes actual
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setFromDate('');
              setToDate('');
              setPage(0);
            }}
          >
            Todas
          </Button>
        </div>
      </Card>

      {/* Tabla */}
      <Card className="overflow-hidden">
        {attendancesQuery.isLoading ? (
          <LoadingState label="Cargando asistencias..." />
        ) : attendancesQuery.error ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(attendancesQuery.error)} />
          </div>
        ) : !data || data.content.length === 0 ? (
          <EmptyState title="Sin asistencias registradas en este período" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Fecha y hora</th>
                    <th className="px-4 py-3">Alumno</th>
                    <th className="px-4 py-3">Registrado por</th>
                    <th className="px-4 py-3">Observaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.content.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {formatDateTime(a.attendedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/students/${a.studentId}`}
                          className="font-medium text-emerald-700 hover:underline"
                        >
                          {a.studentFullName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{a.registeredByName}</td>
                      <td className="px-4 py-3 text-slate-500">{a.notes ?? '—'}</td>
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
