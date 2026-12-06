import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/Login/LoginPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { StudentsPage } from './pages/Students/StudentsPage';
import { StudentDetailPage } from './pages/Students/StudentDetailPage';
import { PlansPage } from './pages/Plans/PlansPage';
import { MembershipsPage } from './pages/Memberships/MembershipsPage';
import { PaymentsPage } from './pages/Payments/PaymentsPage';
import { DailyPassesPage } from './pages/DailyPasses/DailyPassesPage';
import { AttendancePage } from './pages/Attendance/AttendancePage';
import { ExpensesPage } from './pages/Expenses/ExpensesPage';
import { UsersPage } from './pages/Users/UsersPage';
import { AuditLogsPage } from './pages/Audit/AuditLogsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/students" element={<StudentsPage />} />
                <Route path="/students/:id" element={<StudentDetailPage />} />
                <Route path="/memberships" element={<MembershipsPage />} />
                <Route path="/payments" element={<PaymentsPage />} />
                <Route path="/daily-passes" element={<DailyPassesPage />} />
                <Route path="/plans" element={<PlansPage />} />
                <Route path="/attendance" element={<AttendancePage />} />

                <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
                  <Route path="/expenses" element={<ExpensesPage />} />
                  <Route path="/users" element={<UsersPage />} />
                  <Route path="/audit" element={<AuditLogsPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
