import { FormEvent, useCallback, useEffect, useState } from "react";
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
import { ActivityStatusBadge } from "../components/ActionTierBadge";
import CollectionRateTrendsCard from "../components/CollectionRateTrendsCard";
import KenyaMap from "../components/KenyaMap";
import PerformanceKpiStrip, {
  buildStripFromRegion,
} from "../components/PerformanceKpiStrip";
import RegionalComparisonTable from "../components/RegionalComparisonTable";
import VolumeTrendsCard from "../components/VolumeTrendsCard";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import { apiFetch } from "../lib/api";
import type {
  AchievementResponse,
  ChurnResponse,
  DistributorActivityStatus,
  RegionalComparisonResponse,
  RegionRecord,
  UserProfile,
  VolumeTrendsResponse,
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
  const [churn, setChurn] = useState<ChurnResponse | null>(null);
  const [churnFilter, setChurnFilter] = useState<DistributorActivityStatus | "all">("all");
  const [volumeTrends, setVolumeTrends] = useState<VolumeTrendsResponse | null>(null);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [repUsers, setRepUsers] = useState<UserProfile[]>([]);
  const [regions, setRegions] = useState<RegionRecord[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Inline Rep Profile Editor state (for regional_manager / national_manager / admin)
  const [editingRepId, setEditingRepId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editTerritoryId, setEditTerritoryId] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [editErr, setEditErr] = useState<string | null>(null);

  const isRegionalManager = user?.role === "regional_manager";
  const canEditReps =
    user?.role === "regional_manager" ||
    user?.role === "national_manager" ||
    user?.role === "admin";
  const userRegionName = user?.region?.name ?? null;

  const loadRosterData = useCallback(async () => {
    const qs = `?year=${year}&month=${month}`;
    const [achRes, regRes, churnRes, usersRes, regionsRes] = await Promise.all([
      apiFetch<AchievementResponse>(`/reports/achievement${qs}`),
      apiFetch<RegionalComparisonResponse>(`/reports/regional-comparison${qs}`),
      apiFetch<ChurnResponse>(`/reports/churn${qs}`),
      canEditReps ? apiFetch<UserProfile[]>("/users?role=rep") : Promise.resolve([]),
      canEditReps ? apiFetch<RegionRecord[]>("/regions") : Promise.resolve([]),
    ]);
    setAchievement(achRes);
    setRegionalComp(regRes);
    setChurn(churnRes);
    setRepUsers(usersRes);
    setRegions(regionsRes);
  }, [year, month, canEditReps]);

  useEffect(() => {
    setLoading((prev) => prev || !regionalComp);
    setError(null);
    loadRosterData()
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load manager data")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadRosterData, dataVersion]);

  const effectiveTrendRegion =
    selectedRegion ?? (isRegionalManager ? userRegionName : null);

  useEffect(() => {
    let active = true;
    const regionQs = effectiveTrendRegion
      ? `&region=${encodeURIComponent(effectiveTrendRegion)}`
      : "";
    setTrendsLoading(true);
    apiFetch<VolumeTrendsResponse>(
      `/reports/volume-trends?year=${year}&month=${month}${regionQs}`
    )
      .then((res) => {
        if (active) setVolumeTrends(res);
      })
      .catch(() => {
        // Keep previous trends on transient failure.
      })
      .finally(() => {
        if (active) setTrendsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, month, effectiveTrendRegion, dataVersion]);

  function openEditRep(repId: string) {
    const u = repUsers.find((item) => item.id === repId);
    if (!u) return;
    setEditingRepId(u.id);
    setEditName(u.name);
    setEditPhone(u.phone);
    setEditEmail(u.email ?? "");
    setEditPassword("");
    setEditTerritoryId(u.territoryId ?? "");
    setEditActive(u.active ?? true);
    setEditMsg(null);
    setEditErr(null);
  }

  async function handleSaveRep(e: FormEvent) {
    e.preventDefault();
    if (!editingRepId) return;
    setEditSaving(true);
    setEditMsg(null);
    setEditErr(null);
    try {
      await apiFetch(`/users/${editingRepId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          email: editEmail.trim() ? editEmail.trim() : null,
          territoryId: editTerritoryId || null,
          active: editActive,
          ...(editPassword.trim().length >= 8 ? { password: editPassword } : {}),
        }),
      });
      setEditMsg(`Updated profile for ${editName}.`);
      setEditingRepId(null);
      await loadRosterData();
    } catch (err) {
      setEditErr(err instanceof Error ? err.message : "Failed to update rep profile");
    } finally {
      setEditSaving(false);
    }
  }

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

  const selectedRegionSummary = selectedRegion
    ? regionalComp?.regions.find((r) => r.regionName === selectedRegion) ?? null
    : null;

  const selectedRegionPeriodData = selectedRegionSummary && regionalComp
    ? [
        {
          period: "MTD",
          Target: selectedRegionSummary.salesTarget,
          Actual: selectedRegionSummary.salesActual,
        },
        {
          period: `${regionalComp.quarter} QTD`,
          Target: selectedRegionSummary.qtdTarget,
          Actual: selectedRegionSummary.qtdActual,
        },
        {
          period: "YTD",
          Target: selectedRegionSummary.ytdTarget,
          Actual: selectedRegionSummary.ytdActual,
        },
      ]
    : null;

  const editingRepObj = editingRepId
    ? repUsers.find((u) => u.id === editingRepId) ?? null
    : null;
  const editingRepTerritories = editingRepObj?.regionId
    ? regions.find((r) => r.id === editingRepObj.regionId)?.territories ?? []
    : [];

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
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {selectedRegion
                ? `${selectedRegion} Sales: Target vs Actual (Cases)`
                : "Regional Comparison: MTD Target vs Actual (Cases)"}
            </h2>
            {selectedRegion && (
              <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                {selectedRegion}
              </span>
            )}
          </div>
          {selectedRegionPeriodData ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={selectedRegionPeriodData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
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
          ) : regionalChartData.length > 0 ? (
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

      <VolumeTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? effectiveTrendRegion ?? "Global"}
        points={volumeTrends?.points ?? []}
        loading={trendsLoading && !volumeTrends}
      />

      <CollectionRateTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? effectiveTrendRegion ?? "Global"}
        points={volumeTrends?.collectionPoints ?? []}
        loading={trendsLoading && !volumeTrends}
      />

      {regionalComp && (
        <RegionalComparisonTable
          data={regionalComp}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
        />
      )}

      {editMsg && (
        <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-3">
          {editMsg}
        </div>
      )}
      {editErr && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-3">
          {editErr}
        </div>
      )}

      {editingRepId && (
        <form
          onSubmit={handleSaveRep}
          className="bg-white rounded-lg border border-amber-300 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Edit Sales Rep Profile — {editingRepObj?.name}
            </h3>
            <button
              type="button"
              onClick={() => setEditingRepId(null)}
              className="text-xs text-slate-500 hover:underline"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Email (optional)</label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Territory</label>
              <select
                value={editTerritoryId}
                onChange={(e) => setEditTerritoryId(e.target.value)}
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
              >
                <option value="">Unassigned</option>
                {editingRepTerritories.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Reset Password (min 8 chars, optional)
              </label>
              <input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                minLength={editPassword ? 8 : undefined}
                placeholder="Leave blank to keep"
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                />
                Active account
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={editSaving}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded disabled:opacity-50"
            >
              {editSaving ? "Saving..." : "Save Rep Profile"}
            </button>
          </div>
        </form>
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
              <th className="text-right">MoM %</th>
              <th className="text-right">Collection Rate</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredRepRows.map((r, i) => {
              const editable = Boolean(
                canEditReps && r.repId && repUsers.some((u) => u.id === r.repId)
              );
              return (
                <tr key={r.repId ?? `${r.repName ?? i}`} className="border-b border-slate-100">
                  <td className="py-2 font-medium text-slate-900">{r.repName ?? "—"}</td>
                  <td className="py-2">{r.region ?? "—"}</td>
                  <td className="py-2">{r.territory ?? "—"}</td>
                  <td className="py-2 text-right">{Number(r.salesTarget).toLocaleString()}</td>
                  <td className="py-2 text-right font-medium">
                    {Number(r.salesActual).toLocaleString()}
                  </td>
                  <td className="py-2 text-right font-semibold">{fmtPct(r.achievementPct)}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {r.momPct !== undefined && r.momPct !== null ? (
                      <span
                        className={`font-semibold ${
                          r.momPct >= 0 ? "text-emerald-700" : "text-red-600"
                        }`}
                      >
                        {r.momPct >= 0 ? "+" : ""}
                        {(r.momPct * 100).toFixed(1)}%
                        {r.isMomAnomaly && (
                          <span className="ml-1 px-1 py-0.5 text-[10px] rounded bg-amber-100 text-amber-800 border border-amber-200">
                            ±35%
                          </span>
                        )}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 text-right">{fmtPct(r.collectionRate)}</td>
                  <td className="py-2 text-right whitespace-nowrap space-x-2">
                    {editable && r.repId && (
                      <button
                        type="button"
                        onClick={() => openEditRep(r.repId!)}
                        className="text-xs font-medium text-slate-700 hover:underline"
                      >
                        Edit
                      </button>
                    )}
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
              );
            })}
            {filteredRepRows.length === 0 && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-500">
                  No rep rows in this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {(() => {
        const allChurnRows = churn?.rows ?? [];
        const scopedChurnRows =
          !isRegionalManager && selectedRegion
            ? allChurnRows.filter((r) => r.region === selectedRegion)
            : allChurnRows;
        const activeCount = scopedChurnRows.filter(
          (r) => r.activityStatus === "active"
        ).length;
        const atRiskCount = scopedChurnRows.filter(
          (r) => r.activityStatus === "at_risk"
        ).length;
        const churnedCount = scopedChurnRows.filter(
          (r) => r.activityStatus === "churned"
        ).length;
        const visibleChurn =
          churnFilter === "all"
            ? scopedChurnRows
            : scopedChurnRows.filter((r) => r.activityStatus === churnFilter);

        return (
          <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Rolling 3-Month Distributor Activity (Churn Watch)
                  </h2>
                  {!isRegionalManager && selectedRegion && (
                    <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                      Filtered: {selectedRegion}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Click any distributor to inspect MTD/QTD/YTD sales, collections, and trends
                </p>
              </div>

              <div className="no-print flex flex-wrap gap-1.5 text-xs">
                {(
                  [
                    { key: "all", label: `All (${scopedChurnRows.length})` },
                    { key: "active", label: `Active (${activeCount})` },
                    { key: "at_risk", label: `At Risk (${atRiskCount})` },
                    { key: "churned", label: `Churned (${churnedCount})` },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setChurnFilter(btn.key)}
                    className={`px-2.5 py-1 rounded border font-medium ${
                      churnFilter === btn.key
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-2 whitespace-nowrap">Distributor / Outlet</th>
                  <th className="px-2 whitespace-nowrap">Region</th>
                  <th className="px-2 whitespace-nowrap">Territory</th>
                  <th className="px-2 text-right whitespace-nowrap">Target</th>
                  <th className="px-2 text-right whitespace-nowrap">Actual</th>
                  <th className="px-2 text-right whitespace-nowrap">Ach %</th>
                  <th className="px-2 text-right whitespace-nowrap">Billed (KES)</th>
                  <th className="px-2 text-right whitespace-nowrap">Collected (KES)</th>
                  <th className="px-2 text-right whitespace-nowrap">Col Rate</th>
                  <th className="px-2 text-right whitespace-nowrap">Active Months</th>
                  <th className="px-2 whitespace-nowrap">Status</th>
                  <th className="pl-2 text-right whitespace-nowrap">Details</th>
                </tr>
              </thead>
              <tbody>
                {visibleChurn.slice(0, 50).map((r) => (
                  <tr key={r.outletId} className="border-b border-slate-100">
                    <td className="py-2 pr-2 font-medium text-slate-900">
                      <Link
                        to={`/distributor/${r.outletId}`}
                        className="hover:text-amber-700 hover:underline"
                      >
                        {r.outletName}
                      </Link>
                    </td>
                    <td className="px-2 whitespace-nowrap">{r.region}</td>
                    <td className="px-2 whitespace-nowrap">{r.territory}</td>
                    <td className="px-2 text-right whitespace-nowrap">{r.targetCases.toLocaleString()}</td>
                    <td className="px-2 text-right font-medium whitespace-nowrap">{r.actualCases.toLocaleString()}</td>
                    <td className="px-2 text-right font-semibold whitespace-nowrap">{fmtPct(r.achievementPct)}</td>
                    <td className="px-2 text-right whitespace-nowrap">
                      {r.salesBilledKes > 0 ? `KES ${r.salesBilledKes.toLocaleString()}` : "—"}
                    </td>
                    <td className="px-2 text-right whitespace-nowrap">
                      {r.collectionsKes > 0 ? `KES ${r.collectionsKes.toLocaleString()}` : "—"}
                    </td>
                    <td className="px-2 text-right font-semibold whitespace-nowrap">{fmtPct(r.collectionRate)}</td>
                    <td className="px-2 text-right whitespace-nowrap">{r.activeMonthsCount} / 3</td>
                    <td className="px-2 whitespace-nowrap">
                      <ActivityStatusBadge status={r.activityStatus} />
                    </td>
                    <td className="pl-2 text-right whitespace-nowrap">
                      <Link
                        to={`/distributor/${r.outletId}`}
                        className="text-xs font-medium text-amber-700 hover:underline"
                      >
                        View Details →
                      </Link>
                    </td>
                  </tr>
                ))}
                {visibleChurn.length === 0 && (
                  <tr>
                    <td colSpan={12} className="py-6 text-center text-slate-500">
                      No distributors match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
}
