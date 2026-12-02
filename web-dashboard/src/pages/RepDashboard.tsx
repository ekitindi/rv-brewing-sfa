import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ActionTierBadge } from "../components/ActionTierBadge";
import KpiCard from "../components/KpiCard";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import type { RepDetailResponse, RepLeaderboardResponse } from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function RepDashboard({ year, month }: PeriodProps) {
  const { user } = useAuth();
  const [detail, setDetail] = useState<RepDetailResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<RepLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<RepDetailResponse>(`/reports/rep-detail/${user.id}${qs}`),
      apiFetch<RepLeaderboardResponse>(`/reports/rep-leaderboard${qs}`),
    ])
      .then(([detRes, lbRes]) => {
        setDetail(detRes);
        setLeaderboard(lbRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load rep dashboard")
      )
      .finally(() => setLoading(false));
  }, [user, year, month]);

  if (loading) return <div className="text-sm text-slate-600">Loading your territory dashboard...</div>;
  if (error) return <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">{error}</div>;

  const mtd = detail?.summary.mtd;
  const qtd = detail?.summary.qtd;
  const mtdAccent =
    !mtd || mtd.achievementPct === null
      ? "default"
      : mtd.achievementPct >= 0.85
      ? "emerald"
      : mtd.achievementPct >= 0.7
      ? "amber"
      : "red";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            My Territory Performance
          </h1>
          <p className="text-sm text-slate-500">
            {detail?.rep.region ?? "Unassigned"} • {detail?.rep.territory ?? "Unassigned"} — personal targets, SKU volumes, distributors, and peer ranking
          </p>
        </div>
        {detail && <ActionTierBadge tier={detail.summary.collectionActionTier} />}
      </div>

      {detail && mtd && qtd && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="My MTD Sales"
            value={`${mtd.salesActual.toLocaleString()} cases`}
            subtitle={`Target: ${mtd.salesTarget.toLocaleString()} cases (${fmtPct(mtd.achievementPct)})`}
            accent={mtdAccent}
          />
          <KpiCard
            label={`My ${detail.quarter} QTD Sales`}
            value={`${qtd.salesActual.toLocaleString()} cases`}
            subtitle={`Target: ${qtd.salesTarget.toLocaleString()} cases (${fmtPct(qtd.achievementPct)})`}
            accent="amber"
          />
          <KpiCard
            label="My Collections (KES)"
            value={`KES ${mtd.collectionActual.toLocaleString()}`}
            subtitle={
              mtd.collectionTarget
                ? `Billed: KES ${mtd.collectionTarget.toLocaleString()} (${fmtPct(mtd.collectionRate)})`
                : "No billing target in period"
            }
          />
          <KpiCard
            label="Company Peer Rank"
            value={
              leaderboard?.summary.currentUserRank
                ? `#${leaderboard.summary.currentUserRank} of ${leaderboard.summary.totalReps}`
                : "Unranked"
            }
            subtitle={`Company Avg: ${fmtPct(leaderboard?.summary.avgAchievementPct ?? null)} • Top: ${fmtPct(leaderboard?.summary.topAchievementPct ?? null)}`}
            accent="emerald"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            My Distributors ({detail?.distributors.length ?? 0})
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">Distributor</th>
                <th className="text-right">Target</th>
                <th className="text-right">Actual</th>
                <th className="text-right">Ach %</th>
                <th className="text-right">Collected (KES)</th>
              </tr>
            </thead>
            <tbody>
              {detail?.distributors.map((d) => (
                <tr key={d.distributorId} className="border-b border-slate-100">
                  <td className="py-2 font-medium text-slate-900">{d.distributorName}</td>
                  <td className="text-right">{d.targetCases.toLocaleString()}</td>
                  <td className="text-right font-medium">{d.actualCases.toLocaleString()}</td>
                  <td className="text-right">{fmtPct(d.achievementPct)}</td>
                  <td className="text-right">
                    {d.collectionsKes > 0 ? `KES ${d.collectionsKes.toLocaleString()}` : "—"}
                  </td>
                </tr>
              ))}
              {(!detail || detail.distributors.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No distributors recorded for this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
