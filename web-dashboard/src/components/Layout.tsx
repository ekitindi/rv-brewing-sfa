import { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import type { UserRole } from "../types/sfa";

interface LayoutProps {
  year: number;
  month: number;
  availableYears: number[];
  onChangePeriod: (year: number, month: number) => void;
  children: ReactNode;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface NavItem {
  to: string;
  label: string;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/executive",
    label: "Global & Executive",
    roles: ["csuite", "national_manager", "admin"],
  },
  {
    to: "/manager",
    label: "Regional & Team",
    roles: ["regional_manager", "national_manager", "csuite", "admin"],
  },
  {
    to: "/rep",
    label: "My Territory & Peers",
    roles: ["rep"],
  },
  {
    to: "/appraisals",
    label: "Appraisals",
    roles: ["csuite", "national_manager", "regional_manager", "rep", "admin"],
  },
  {
    to: "/manage",
    label: "Team, Regions & Sync",
    roles: ["national_manager", "admin"],
  },
];

export default function Layout({
  year,
  month,
  availableYears,
  onChangePeriod,
  children,
}: LayoutProps) {
  const { user, logout } = useAuth();
  const { status: syncStatus } = useSync();
  const navigate = useNavigate();

  const visibleNav = user
    ? NAV_ITEMS.filter((item) => item.roles.includes(user.role))
    : [];

  const currentYear = new Date().getUTCFullYear();
  const yearSet = new Set<number>([currentYear - 1, currentYear, year, ...availableYears]);
  const yearOptions = Array.from(yearSet).sort((a, b) => a - b);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <aside className="no-print w-full md:w-64 bg-slate-900 text-slate-100 flex flex-col justify-between shrink-0">
        <div>
          <div className="px-5 py-4 border-b border-slate-800">
            <div className="text-lg font-bold text-amber-400">
              RV Brewing SFA
            </div>
            <div className="text-xs text-slate-400">
              Sales Force Automation
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {visibleNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-amber-500 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {user && (
          <div className="p-4 border-t border-slate-800 space-y-3">
            <div>
              <div className="text-sm font-medium text-white">{user.name}</div>
              <span className="inline-block mt-1 px-2 py-0.5 text-[11px] uppercase tracking-wide rounded bg-slate-800 text-amber-300 border border-slate-700">
                {user.role.replace("_", " ")}
              </span>
              {user.region?.name && (
                <div className="text-[11px] text-slate-400 mt-1">
                  Region: {user.region.name}
                  {user.territory?.name ? ` • ${user.territory.name}` : ""}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              Sign Out
            </button>
          </div>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm font-medium text-slate-600">
              Reporting Period:{" "}
              <span className="text-slate-900 font-semibold">
                {MONTH_NAMES[month - 1]} {year}
              </span>
            </div>

            {syncStatus && (
              <span
                title={
                  syncStatus.lastError
                    ? `Excel sync error: ${syncStatus.lastError}`
                    : syncStatus.lastSyncedAt
                    ? `Workbook last synced ${new Date(syncStatus.lastSyncedAt).toLocaleString()}`
                    : "Live Excel Sync"
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  syncStatus.syncing
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : syncStatus.lastError
                    ? "bg-red-50 text-red-700 border-red-200"
                    : syncStatus.watching
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    syncStatus.syncing
                      ? "bg-amber-500 animate-pulse"
                      : syncStatus.lastError
                      ? "bg-red-500"
                      : syncStatus.watching
                      ? "bg-emerald-500"
                      : "bg-slate-400"
                  }`}
                />
                {syncStatus.syncing
                  ? "Syncing workbook..."
                  : syncStatus.lastError
                  ? "Sync error"
                  : syncStatus.watching
                  ? `Live Excel Sync${
                      syncStatus.lastSyncedAt
                        ? ` • ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}`
                        : ""
                    }`
                  : "Auto-sync off"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500" htmlFor="period-month">
              Month
            </label>
            <select
              id="period-month"
              value={month}
              onChange={(e) => onChangePeriod(year, Number(e.target.value))}
              className="border border-slate-300 rounded px-2.5 py-1 text-sm bg-white"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <label className="text-xs text-slate-500 ml-2" htmlFor="period-year">
              Year
            </label>
            <select
              id="period-year"
              value={year}
              onChange={(e) => onChangePeriod(Number(e.target.value), month)}
              className="border border-slate-300 rounded px-2.5 py-1 text-sm bg-white"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
