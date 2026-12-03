import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SyncProvider, useSync } from "./context/SyncContext";
import { apiFetch } from "./lib/api";
import AdminPage from "./pages/AdminPage";
import AppraisalsPage from "./pages/AppraisalsPage";
import DistributorDetailPage from "./pages/DistributorDetailPage";
import ExecutiveDashboard from "./pages/ExecutiveDashboard";
import LoginPage, { defaultRouteForRole } from "./pages/LoginPage";
import ManagerDashboard from "./pages/ManagerDashboard";
import ProfilePage from "./pages/ProfilePage";
import RepDashboard from "./pages/RepDashboard";
import RepDetailPage from "./pages/RepDetailPage";
import type { PeriodsResponse, UserRole } from "./types/sfa";

function ProtectedRoute({
  allowedRoles,
  year,
  month,
  availableYears,
  onChangePeriod,
  children,
}: {
  allowedRoles: UserRole[];
  year: number;
  month: number;
  availableYears: number[];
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
    <Layout
      year={year}
      month={month}
      availableYears={availableYears}
      onChangePeriod={onChangePeriod}
    >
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

function AppRoutes() {
  const { user } = useAuth();
  const { dataVersion } = useSync();
  const now = new Date();
  const [period, setPeriod] = useState({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
  });
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const userPickedPeriodRef = useRef(false);

  useEffect(() => {
    if (!user) {
      userPickedPeriodRef.current = false;
      return;
    }
    apiFetch<PeriodsResponse>("/reports/periods")
      .then((res) => {
        if (res.latest && !userPickedPeriodRef.current) {
          setPeriod({ year: res.latest.year, month: res.latest.month });
        }
        const years = Array.from(new Set(res.periods.map((p) => p.year)));
        setAvailableYears(years);
      })
      .catch(() => {
        // Keep current calendar period if periods lookup fails.
      });
  }, [user, dataVersion]);

  function handleChangePeriod(year: number, month: number) {
    userPickedPeriodRef.current = true;
    setPeriod({ year, month });
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route
        path="/rep"
        element={
          <ProtectedRoute
            allowedRoles={["rep", "admin"]}
            year={period.year}
            month={period.month}
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <RepDashboard year={period.year} month={period.month} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/rep/:repId"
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
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <RepDetailPage year={period.year} month={period.month} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/distributor/:distributorId"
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
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <DistributorDetailPage year={period.year} month={period.month} />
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
            availableYears={availableYears}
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
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <ExecutiveDashboard year={period.year} month={period.month} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/appraisals"
        element={
          <ProtectedRoute
            allowedRoles={[
              "csuite",
              "national_manager",
              "regional_manager",
              "rep",
              "admin",
            ]}
            year={period.year}
            month={period.month}
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <AppraisalsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/manage"
        element={
          <ProtectedRoute
            allowedRoles={["national_manager", "admin"]}
            year={period.year}
            month={period.month}
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <AdminPage year={period.year} month={period.month} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute
            allowedRoles={[
              "csuite",
              "national_manager",
              "regional_manager",
              "rep",
              "admin",
            ]}
            year={period.year}
            month={period.month}
            availableYears={availableYears}
            onChangePeriod={handleChangePeriod}
          >
            <ProfilePage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SyncProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SyncProvider>
    </AuthProvider>
  );
}
