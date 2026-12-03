import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
  RepDetailResponse,
  RepLeaderboardResponse,
  VolumeTrendsResponse,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function RepDashboard({ year, month }: PeriodProps) {
  const { user } = useAuth();
  const { dataVersion } = useSync();
  const [detail, setDetail] = useState<RepDetailResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<RepLeaderboardResponse | null>(null);
  const [volumeTrends, setVolumeTrends] = useState<VolumeTrendsResponse | null>(null);
  const [distFilter, setDistFilter] = useState<DistributorActivityStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading((prev) => prev || !detail);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<RepDetailResponse>(`/reports/rep-detail/${user.id}${qs}`),
      apiFetch<RepLeaderboardResponse>(`/reports/rep-leaderboard${qs}`),
      apiFetch<VolumeTrendsResponse>(`/reports/volume-trends${qs}`),
    ])
      .then(([detRes, lbRes, trendRes]) => {
        setDetail(detRes);
        setLeaderboard(lbRes);
        setVolumeTrends(trendRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load rep dashboard")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, year, month, dataVersion]);

  if (loading) {
    return <div className="text-sm text-slate-600">Loading your territory dashboard...</div>;
  }
  if (error) {
    return (
      <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">
        {error}
      </div>
    );
  }

  const rankBadge = leaderboard?.summary.currentUserRank
    ? `Rank #${leaderboard.summary.currentUserRank} of ${leaderboard.summary.totalReps} reps (Company Avg: ${fmtPct(leaderboard.summary.avgAchievementPct)})`
    : null;

  const stripData = detail
    ? buildStripFromRepDetail(
        detail,
        `${detail.rep.name} — ${detail.rep.territory ?? "Territory"}`,
        rankBadge
      )
    : null;

  const allDistributors = detail?.distributors ?? [];
  const activeDistCount = allDistributors.filter(
    (d) => (d.activityStatus ?? "churned") === "active"
  ).length;
  const atRiskDistCount = allDistributors.filter(
    (d) => d.activityStatus === "at_risk"
  ).length;
  const churnedDistCount = allDistributors.filter(
    (d) => (d.activityStatus ?? "churned") === "churned"
  ).length;
  const visibleDistributors =
    distFilter === "all"
      ? allDistributors
      : allDistributors.filter((d) => (d.activityStatus ?? "churned") === distFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          My Territory Performance
        </h1>
        <p className="text-sm text-slate-500">
          {detail?.rep.region ?? "Unassigned"} • {detail?.rep.territory ?? "Unassigned"} — personal targets, collections, SKU volumes, distributors, and peer ranking
        </p>
      </div>

      {stripData && <PerformanceKpiStrip data={stripData} />}

      <VolumeTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? detail?.rep.name ?? "My Territory"}
        points={volumeTrends?.points ?? []}
      />

      <CollectionRateTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? detail?.rep.name ?? "My Territory"}
        points={volumeTrends?.collectionPoints ?? []}
      />

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          My SKU Volumes (Cases)
        </h2>
        {detail && detail.skus.some((s) => s.volume > 0) ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={detail.skus.filter((s) => s.volume > 0)}>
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
            No SKU volume recorded for this period.
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              My Distributors ({allDistributors.length})
            </h2>
            <p className="text-xs text-slate-500">
              Click any distributor to inspect MTD/QTD/YTD sales, collections, and trends
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { key: "all", label: `All (${allDistributors.length})` },
                { key: "active", label: `Active (${activeDistCount})` },
                { key: "at_risk", label: `At Risk (${atRiskDistCount})` },
                { key: "churned", label: `Churned (${churnedDistCount})` },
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
              <th className="px-2.5 text-right whitespace-nowrap">Target</th>
              <th className="px-2.5 text-right whitespace-nowrap">Actual</th>
              <th className="px-2.5 text-right whitespace-nowrap">Ach %</th>
              <th className="px-2.5 text-right whitespace-nowrap">Billed (KES)</th>
              <th className="px-2.5 text-right whitespace-nowrap">Collected (KES)</th>
              <th className="px-2.5 text-right whitespace-nowrap">Col Rate</th>
              <th className="px-2.5 text-right whitespace-nowrap">Active Months</th>
              <th className="px-2.5 text-left whitespace-nowrap">Status</th>
              <th className="pl-2.5 text-right whitespace-nowrap">Details</th>
            </tr>
          </thead>
          <tbody>
            {visibleDistributors.map((d) => (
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
                <td className="px-2.5 text-right font-semibold whitespace-nowrap">{fmtPct(d.achievementPct)}</td>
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
            {visibleDistributors.length === 0 && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-slate-500">
                  {allDistributors.length === 0
                    ? "No distributors recorded for this period."
                    : "No distributors match the selected status filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Company-Wide Sales Rep Peer Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Ranked by MTD achievement % across all territories
            </p>
          </div>
        </div>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">Rank</th>
              <th>Rep</th>
              <th>Region</th>
              <th>Territory</th>
              <th className="text-right">Target (Cases)</th>
              <th className="text-right">Actual (Cases)</th>
              <th className="text-right">MTD Ach %</th>
              <th className="text-right">QTD Ach %</th>
              <th className="text-right">Collection Rate</th>
            </tr>
          </thead>
          <tbody>
            {leaderboard?.rows.map((r) => (
              <tr
                key={r.repId}
                className={`border-b border-slate-100 ${
                  r.isCurrentUser ? "bg-amber-50 font-semibold" : ""
                }`}
              >
                <td className="py-2">#{r.rank}</td>
                <td className="text-slate-900">
                  {r.repName}
                  {r.isCurrentUser && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] uppercase rounded bg-amber-200 text-amber-900">
                      You
                    </span>
                  )}
                </td>
                <td>{r.region}</td>
                <td>{r.territory}</td>
                <td className="text-right">{r.salesTarget.toLocaleString()}</td>
                <td className="text-right">{r.salesActual.toLocaleString()}</td>
                <td className="text-right">{fmtPct(r.achievementPct)}</td>
                <td className="text-right">{fmtPct(r.qtdAchievementPct)}</td>
                <td className="text-right">{fmtPct(r.collectionRate)}</td>
              </tr>
            ))}
            {(!leaderboard || leaderboard.rows.length === 0) && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-500">
                  No peer data for this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
