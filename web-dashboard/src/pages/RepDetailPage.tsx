import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ActivityStatusBadge } from "../components/ActionTierBadge";
import CollectionRateTrendsCard from "../components/CollectionRateTrendsCard";
import PerformanceKpiStrip, {
  buildStripFromRepDetail,
} from "../components/PerformanceKpiStrip";
import VolumeTrendsCard from "../components/VolumeTrendsCard";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import { apiFetch } from "../lib/api";
import type {
  DistributorActivityStatus,
  RegionRecord,
  RepDetailResponse,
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

export default function RepDetailPage({ year, month }: PeriodProps) {
  const { repId } = useParams<{ repId: string }>();
  const { user } = useAuth();
  const { dataVersion } = useSync();
  const [data, setData] = useState<RepDetailResponse | null>(null);
  const [volumeTrends, setVolumeTrends] = useState<VolumeTrendsResponse | null>(null);
  const [distFilter, setDistFilter] = useState<DistributorActivityStatus | "all">("all");
  const [repUser, setRepUser] = useState<UserProfile | null>(null);
  const [regions, setRegions] = useState<RegionRecord[]>([]);
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRegionId, setEditRegionId] = useState("");
  const [editTerritoryId, setEditTerritoryId] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [editErr, setEditErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canManageRep =
    user?.role === "admin" ||
    user?.role === "national_manager" ||
    user?.role === "regional_manager";
  const canTransferRegion =
    user?.role === "admin" || user?.role === "national_manager";

  const loadRepDetail = useCallback(async () => {
    if (!repId) return;
    const qs = `?year=${year}&month=${month}`;
    const [detRes, trendRes, usersRes, regsRes] = await Promise.all([
      apiFetch<RepDetailResponse>(`/reports/rep-detail/${repId}${qs}`),
      apiFetch<VolumeTrendsResponse>(`/reports/volume-trends${qs}&repId=${repId}`),
      canManageRep ? apiFetch<UserProfile[]>("/users?role=rep") : Promise.resolve([]),
      canManageRep ? apiFetch<RegionRecord[]>("/regions") : Promise.resolve([]),
    ]);
    setData(detRes);
    setVolumeTrends(trendRes);
    const foundUser = usersRes.find((u) => u.id === repId) ?? null;
    setRepUser(foundUser);
    setRegions(regsRes);
  }, [repId, year, month, canManageRep]);

  useEffect(() => {
    if (!repId) return;
    setLoading((prev) => prev || !data);
    setError(null);
    loadRepDetail()
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load rep details")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadRepDetail, dataVersion]);

  function openEditForm() {
    if (!repUser) return;
    setEditName(repUser.name);
    setEditPhone(repUser.phone);
    setEditEmail(repUser.email ?? "");
    setEditRegionId(repUser.regionId ?? "");
    setEditTerritoryId(repUser.territoryId ?? "");
    setEditPassword("");
    setEditMsg(null);
    setEditErr(null);
    setShowEdit(true);
  }

  async function handleSaveRepProfile(e: FormEvent) {
    e.preventDefault();
    if (!repId) return;
    setEditSaving(true);
    setEditMsg(null);
    setEditErr(null);
    try {
      await apiFetch(`/users/${repId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          email: editEmail.trim() ? editEmail.trim() : null,
          ...(canTransferRegion ? { regionId: editRegionId || null } : {}),
          territoryId: editTerritoryId || null,
          ...(editPassword.trim().length >= 8 ? { password: editPassword } : {}),
        }),
      });
      setEditMsg("Sales rep profile updated.");
      setShowEdit(false);
      await loadRepDetail();
    } catch (err) {
      setEditErr(err instanceof Error ? err.message : "Failed to update rep profile");
    } finally {
      setEditSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-slate-600">Loading rep details...</div>;
  if (error || !data) {
    return (
      <div className="space-y-3">
        <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">
          {error ?? "Sales rep not found"}
        </div>
        <Link to="/" className="text-sm text-amber-700 hover:underline">
          ← Back to dashboard
        </Link>
      </div>
    );
  }

  const backPath =
    user?.role === "rep" ? "/rep" : "/manager";

  const stripData = buildStripFromRepDetail(
    data,
    `${data.rep.name} (${data.rep.territory ?? "Territory"})`,
    data.rep.region ? `Region: ${data.rep.region}` : null
  );

  const editTerritoryOptions =
    regions.find((r) => r.id === editRegionId)?.territories ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to={backPath} className="text-xs font-medium text-amber-700 hover:underline">
            ← Back to overview
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{data.rep.name}</h1>
          <p className="text-sm text-slate-500">
            Region: <strong className="text-slate-700">{data.rep.region ?? "Unassigned"}</strong>
            {" • "}Territory:{" "}
            <strong className="text-slate-700">{data.rep.territory ?? "Unassigned"}</strong>
          </p>
        </div>

        {canManageRep && repUser && (
          <button
            type="button"
            onClick={() => (showEdit ? setShowEdit(false) : openEditForm())}
            className="no-print px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
          >
            {showEdit ? "Close Editor" : "Edit Rep Profile"}
          </button>
        )}
      </div>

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

      {showEdit && repUser && (
        <form
          onSubmit={handleSaveRepProfile}
          className="bg-white rounded-lg border border-amber-300 p-4 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Edit Sales Rep Profile
          </h2>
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
            {canTransferRegion && (
              <div>
                <label className="block text-xs text-slate-600 mb-1">Region</label>
                <select
                  value={editRegionId}
                  onChange={(e) => {
                    setEditRegionId(e.target.value);
                    setEditTerritoryId("");
                  }}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
                >
                  <option value="">Unassigned</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs text-slate-600 mb-1">Territory</label>
              <select
                value={editTerritoryId}
                onChange={(e) => setEditTerritoryId(e.target.value)}
                disabled={!editRegionId}
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white disabled:bg-slate-100"
              >
                <option value="">Unassigned</option>
                {editTerritoryOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                New Password (optional)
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
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={editSaving}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded disabled:opacity-50"
            >
              {editSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      <PerformanceKpiStrip data={stripData} />

      <VolumeTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? data.rep.name}
        points={volumeTrends?.points ?? []}
      />

      <CollectionRateTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? data.rep.name}
        points={volumeTrends?.collectionPoints ?? []}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            SKU Volume Breakdown (Cases)
          </h2>
          {data.skus.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.skus.filter((s) => s.volume > 0)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="skuName" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number) => `${Number(value).toLocaleString()} cases`}
                  />
                  <Bar dataKey="volume" name="Volume (Cases)" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500">
              No SKU volumes recorded in this period.
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Weekly Sales Tracking (Cases)
          </h2>
          {data.weeklySales.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.weeklySales.map((w) => ({
                    weekLabel: `Week ${w.week}`,
                    sales: w.sales,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="weekLabel" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number) => `${Number(value).toLocaleString()} cases`}
                  />
                  <Bar dataKey="sales" name="Sales (Cases)" fill="#0f766e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500">
              No weekly breakdown logged for this month.
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Distributor Performance &amp; Collections ({data.distributors.length})
            </h2>
            <p className="text-xs text-slate-500">
              Click any distributor to inspect MTD/QTD/YTD sales, collections, and trends
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { key: "all", label: `All (${data.distributors.length})` },
                {
                  key: "active",
                  label: `Active (${data.distributors.filter((d) => (d.activityStatus ?? "churned") === "active").length})`,
                },
                {
                  key: "at_risk",
                  label: `At Risk (${data.distributors.filter((d) => d.activityStatus === "at_risk").length})`,
                },
                {
                  key: "churned",
                  label: `Churned (${data.distributors.filter((d) => (d.activityStatus ?? "churned") === "churned").length})`,
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setDistFilter(btn.key)}
                className={`px-2.5 py-1 rounded border font-medium ${
                  distFilter === btn.key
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
              <th className="py-2 pr-2.5 whitespace-nowrap">Distributor</th>
              <th className="px-2.5 text-right whitespace-nowrap">Target (Cases)</th>
              <th className="px-2.5 text-right whitespace-nowrap">Actual (Cases)</th>
              <th className="px-2.5 text-right whitespace-nowrap">Achievement</th>
              <th className="px-2.5 text-right whitespace-nowrap">Billed (KES)</th>
              <th className="px-2.5 text-right whitespace-nowrap">Collected (KES)</th>
              <th className="px-2.5 text-right whitespace-nowrap">Col Rate</th>
              <th className="px-2.5 text-right whitespace-nowrap">Active Months</th>
              <th className="px-2.5 text-left whitespace-nowrap">Status</th>
              <th className="pl-2.5 text-right whitespace-nowrap">Details</th>
            </tr>
          </thead>
          <tbody>
            {data.distributors
              .filter(
                (d) =>
                  distFilter === "all" || (d.activityStatus ?? "churned") === distFilter
              )
              .map((d) => (
                <tr key={d.distributorId} className="border-b border-slate-100">
                  <td className="py-2 pr-2.5 font-medium text-slate-900">
                    <Link
                      to={`/distributor/${d.distributorId}`}
                      className="hover:text-amber-700 hover:underline"
                    >
                      {d.distributorName}
                    </Link>
                  </td>
                  <td className="px-2.5 text-right whitespace-nowrap">{d.targetCases.toLocaleString()}</td>
                  <td className="px-2.5 text-right font-medium whitespace-nowrap">{d.actualCases.toLocaleString()}</td>
                  <td className="px-2.5 text-right whitespace-nowrap">{fmtPct(d.achievementPct)}</td>
                  <td className="px-2.5 text-right whitespace-nowrap">
                    {d.salesBilledKes > 0 ? `KES ${d.salesBilledKes.toLocaleString()}` : "—"}
                  </td>
                  <td className="px-2.5 text-right whitespace-nowrap">
                    {d.collectionsKes > 0 ? `KES ${d.collectionsKes.toLocaleString()}` : "—"}
                  </td>
                  <td className="px-2.5 text-right font-semibold whitespace-nowrap">{fmtPct(d.collectionRate)}</td>
                  <td className="px-2.5 text-right whitespace-nowrap">{d.activeMonthsCount ?? 0} / 3</td>
                  <td className="px-2.5 text-left whitespace-nowrap">
                    <ActivityStatusBadge status={d.activityStatus ?? "churned"} />
                  </td>
                  <td className="pl-2.5 text-right whitespace-nowrap">
                    <Link
                      to={`/distributor/${d.distributorId}`}
                      className="text-xs font-medium text-amber-700 hover:underline"
                    >
                      View Details →
                    </Link>
                  </td>
                </tr>
              ))}
            {data.distributors.filter(
              (d) => distFilter === "all" || (d.activityStatus ?? "churned") === distFilter
            ).length === 0 && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-slate-500">
                  No distributor records match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
