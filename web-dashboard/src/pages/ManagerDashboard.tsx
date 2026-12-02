import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import KenyaMap from "../components/KenyaMap";
import PerformanceKpiStrip, {
  buildStripFromRegion,
} from "../components/PerformanceKpiStrip";
import RegionalComparisonTable from "../components/RegionalComparisonTable";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import { apiFetch } from "../lib/api";
import type {
  AchievementResponse,
  RegionalComparisonResponse,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function ManagerDashboard({ year, month }: PeriodProps) {
  const { user } = useAuth();
  const { dataVersion } = useSync();
  const [achievement, setAchievement] = useState<AchievementResponse | null>(null);
  const [regionalComp, setRegionalComp] = useState<RegionalComparisonResponse | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isRegionalManager = user?.role === "regional_manager";
  const userRegionName = user?.region?.name ?? null;

  useEffect(() => {
    setLoading((prev) => prev || !regionalComp);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<AchievementResponse>(`/reports/achievement${qs}`),
      apiFetch<RegionalComparisonResponse>(`/reports/regional-comparison${qs}`),
    ])
      .then(([achRes, regRes]) => {
        setAchievement(achRes);
        setRegionalComp(regRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load manager data")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, dataVersion]);

  if (loading) return <div className="text-sm text-slate-600">Loading manager dashboard...</div>;
  if (error) {
    return (
      <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">
        {error}
      </div>
    );
  }

  // Regional manager defaults to their own region unless hovering/selecting another region on the map.
  const activeRegionName =
    hoveredRegion ?? selectedRegion ?? (isRegionalManager ? userRegionName : null);

  const scopeBadge = hoveredRegion
    ? "(Hover preview)"
    : selectedRegion
    ? "(Selected region — click Reset to clear)"
    : isRegionalManager && userRegionName
    ? "(Your Region — hover or click another region on the map to compare)"
    : "(Global Totals)";

  const stripData = regionalComp
    ? buildStripFromRegion(regionalComp, activeRegionName, scopeBadge)
    : null;

  // Regional manager's Rep Roster is always scoped to their own region by the backend.
  const allRepRows = achievement?.rows ?? [];
  const filteredRepRows =
    !isRegionalManager && selectedRegion
      ? allRepRows.filter((r) => r.region === selectedRegion)
      : allRepRows;

  const mapRows = (regionalComp?.regions ?? []).map((reg) => ({
    region: reg.regionName,
    salesTarget: reg.salesTarget,
    salesActual: reg.salesActual,
    achievementPct: reg.achievementPct,
    collectionRate: reg.collectionRate,
  }));

  const regionalChartData = (regionalComp?.regions ?? []).map((reg) => ({
    region: reg.regionName.replace(" Kenya", ""),
    Target: reg.salesTarget,
    Actual: reg.salesActual,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isRegionalManager
            ? `${userRegionName ?? "Regional"} Performance & Regional Comparison`
            : "Regional & Team Performance"}
        </h1>
        <p className="text-sm text-slate-500">
          Hover or select any region on the map to inspect MTD, QTD, YTD, MoM, and Collections KPIs; click any rep in your roster to view full details
        </p>
      </div>

      {stripData && <PerformanceKpiStrip data={stripData} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <KenyaMap
          rows={mapRows}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
          onHoverRegion={setHoveredRegion}
        />

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Regional Comparison: MTD Target vs Actual (Cases)
          </h2>
          {regionalChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionalChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="region" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number) => `${Number(value).toLocaleString()} cases`}
                  />
                  <Legend />
                  <Bar dataKey="Target" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No regional data in period.
            </div>
          )}
        </div>
      </div>

      {regionalComp && (
        <RegionalComparisonTable
          data={regionalComp}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
        />
      )}

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            {isRegionalManager
              ? `${userRegionName ?? "Region"} Sales Rep Roster (${filteredRepRows.length})`
              : `Sales Rep Roster (${filteredRepRows.length})`}
          </h2>
          {!isRegionalManager && selectedRegion && (
            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
              Filtered: {selectedRegion}
            </span>
          )}
        </div>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">Rep</th>
              <th>Region</th>
              <th>Territory</th>
              <th className="text-right">Target (Cases)</th>
              <th className="text-right">Actual (Cases)</th>
              <th className="text-right">Achievement</th>
              <th className="text-right">Collection Rate</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredRepRows.map((r, i) => (
              <tr key={r.repId ?? `${r.repName ?? i}`} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{r.repName ?? "—"}</td>
                <td>{r.region ?? "—"}</td>
                <td>{r.territory ?? "—"}</td>
                <td className="text-right">{Number(r.salesTarget).toLocaleString()}</td>
                <td className="text-right font-medium">
                  {Number(r.salesActual).toLocaleString()}
                </td>
                <td className="text-right font-semibold">{fmtPct(r.achievementPct)}</td>
                <td className="text-right">{fmtPct(r.collectionRate)}</td>
                <td className="text-right">
                  {r.repId ? (
                    <Link
                      to={`/rep/${r.repId}`}
                      className="text-xs font-medium text-amber-700 hover:underline"
                    >
                      View Details →
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
            {filteredRepRows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-500">
                  No rep rows in this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
