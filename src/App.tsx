import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/Login/LoginPage';
import { ModulePlaceholder } from './components/common/ModulePlaceholder';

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
                <Route
                  path="/"
                  element={
                    <ModulePlaceholder
                      title="Dashboard"
                      description="Módulo en implementación en la Parte 2 de la Fase 8."
                    />
                  }
                />
                <Route
                  path="/students"
                  element={
                    <ModulePlaceholder
                      title="Alumnos"
                      description="Módulo en implementación en la Parte 2 de la Fase 8."
                    />
                  }
                />
                <Route
                  path="/memberships"
                  element={
                    <ModulePlaceholder
                      title="Membresías"
                      description="Módulo en implementación en la Parte 3 de la Fase 8."
                    />
                  }
                />
                <Route
                  path="/payments"
                  element={
                    <ModulePlaceholder
                      title="Pagos"
                      description="Módulo en implementación en la Parte 3 de la Fase 8."
                    />
                  }
                />
                <Route
                  path="/daily-passes"
                  element={
                    <ModulePlaceholder
                      title="Pases diarios"
                      description="Módulo en implementación en la Parte 3 de la Fase 8."
                    />
                  }
                />
                <Route
                  path="/plans"
                  element={
                    <ModulePlaceholder
                      title="Planes"
                      description="Módulo en implementación en la Parte 3 de la Fase 8."
                    />
                  }
                />
                <Route
                  path="/attendance"
                  element={
                    <ModulePlaceholder
                      title="Asistencia opcional"
                      description="Módulo en implementación en la Parte 4 de la Fase 8."
                    />
                  }
                />

                <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
                  <Route
                    path="/expenses"
                    element={
                      <ModulePlaceholder
                        title="Gastos"
                        description="Módulo en implementación en la Parte 4 de la Fase 8."
                      />
                    }
                  />
                  <Route
                    path="/users"
                    element={
                      <ModulePlaceholder
                        title="Usuarios"
                        description="Módulo en implementación en la Parte 4 de la Fase 8."
                      />
                    }
                  />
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
