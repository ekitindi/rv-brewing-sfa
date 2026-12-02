import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AdminPage from "./pages/AdminPage";
import ExecutiveDashboard from "./pages/ExecutiveDashboard";
import LoginPage, { defaultRouteForRole } from "./pages/LoginPage";
import ManagerDashboard from "./pages/ManagerDashboard";
import RepDashboard from "./pages/RepDashboard";
import type { UserRole } from "./types/sfa";

function ProtectedRoute({
  allowedRoles,
  year,
  month,
  onChangePeriod,
  children,
}: {
  allowedRoles: UserRole[];
  year: number;
  month: number;
  onChangePeriod: (year: number, month: number) => void;
  children: JSX.Element;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={defaultRouteForRole(user.role)} replace />;
  }

  return (
    <Layout year={year} month={month} onChangePeriod={onChangePeriod}>
      {children}
    </Layout>
  );
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={defaultRouteForRole(user.role)} replace />;
}

export default function App() {
  const now = new Date();
  const [period, setPeriod] = useState({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
  });

  function handleChangePeriod(year: number, month: number) {
    setPeriod({ year, month });
  }

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<HomeRedirect />} />

          <Route
            path="/rep"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "rep",
                  "regional_manager",
                  "national_manager",
                  "csuite",
                  "admin",
                ]}
                year={period.year}
                month={period.month}
                onChangePeriod={handleChangePeriod}
              >
                <RepDashboard year={period.year} month={period.month} />
              </ProtectedRoute>
            }
          />

          <Route
            path="/manager"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "regional_manager",
                  "national_manager",
                  "csuite",
                  "admin",
                ]}
                year={period.year}
                month={period.month}
                onChangePeriod={handleChangePeriod}
              >
                <ManagerDashboard year={period.year} month={period.month} />
              </ProtectedRoute>
            }
          />

          <Route
            path="/executive"
            element={
              <ProtectedRoute
                allowedRoles={["csuite", "national_manager", "admin"]}
                year={period.year}
                month={period.month}
                onChangePeriod={handleChangePeriod}
              >
                <ExecutiveDashboard year={period.year} month={period.month} />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute
                allowedRoles={["admin"]}
                year={period.year}
                month={period.month}
                onChangePeriod={handleChangePeriod}
              >
                <AdminPage year={period.year} month={period.month} />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
