import { useEffect, useState } from "react";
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
import { ActionTierBadge } from "../components/ActionTierBadge";
import KpiCard from "../components/KpiCard";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import type { RepDetailResponse } from "../types/sfa";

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
  const [data, setData] = useState<RepDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!repId) return;
    setLoading(true);
    setError(null);
    apiFetch<RepDetailResponse>(`/reports/rep-detail/${repId}?year=${year}&month=${month}`)
      .then((res) => setData(res))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load rep details")
      )
      .finally(() => setLoading(false));
  }, [repId, year, month]);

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

  const mtd = data.summary.mtd;
  const qtd = data.summary.qtd;
  const ytd = data.summary.ytd;
  const mtdAccent =
    mtd.achievementPct === null
      ? "default"
      : mtd.achievementPct >= 0.85
      ? "emerald"
      : mtd.achievementPct >= 0.7
      ? "amber"
      : "red";

  const backPath =
    user?.role === "csuite" || user?.role === "national_manager" || user?.role === "admin"
      ? "/manager"
      : user?.role === "regional_manager"
      ? "/manager"
      : "/rep";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={backPath} className="text-xs font-medium text-amber-700 hover:underline">
            ← Back to overview
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {data.rep.name}
          </h1>
          <p className="text-sm text-slate-500">
            Region: <strong className="text-slate-700">{data.rep.region ?? "Unassigned"}</strong>
            {" • "}Territory:{" "}
            <strong className="text-slate-700">{data.rep.territory ?? "Unassigned"}</strong>
          </p>
        </div>
        <ActionTierBadge tier={data.summary.collectionActionTier} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="MTD Sales Volume"
          value={`${mtd.salesActual.toLocaleString()} cases`}
          subtitle={`Target: ${mtd.salesTarget.toLocaleString()} cases (${fmtPct(mtd.achievementPct)})`}
          accent={mtdAccent}
        />
        <KpiCard
          label={`${data.quarter} QTD Volume`}
          value={`${qtd.salesActual.toLocaleString()} cases`}
          subtitle={`Target: ${qtd.salesTarget.toLocaleString()} cases (${fmtPct(qtd.achievementPct)})`}
          accent="amber"
        />
        <KpiCard
          label="YTD Sales Volume"
          value={`${ytd.salesActual.toLocaleString()} cases`}
          subtitle={`Target: ${ytd.salesTarget.toLocaleString()} cases (${fmtPct(ytd.achievementPct)})`}
        />
        <KpiCard
          label="Collections (KES)"
          value={`KES ${mtd.collectionActual.toLocaleString()}`}
          subtitle={
            mtd.collectionTarget
              ? `Billed: KES ${mtd.collectionTarget.toLocaleString()} (${fmtPct(mtd.collectionRate)})`
              : "No billing target in period"
          }
          accent={
            mtd.collectionRate === null
              ? "default"
              : mtd.collectionRate >= 0.85
              ? "emerald"
              : mtd.collectionRate >= 0.7
              ? "amber"
              : "red"
          }
        />
      </div>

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

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Distributor Performance &amp; Collections ({data.distributors.length})
        </h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">Distributor</th>
              <th className="text-right">Target (Cases)</th>
              <th className="text-right">Actual (Cases)</th>
              <th className="text-right">Achievement</th>
              <th className="text-right">Billed (KES)</th>
              <th className="text-right">Collected (KES)</th>
              <th className="text-right">Collection Rate</th>
            </tr>
          </thead>
          <tbody>
            {data.distributors.map((d) => (
              <tr key={d.distributorId} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{d.distributorName}</td>
                <td className="text-right">{d.targetCases.toLocaleString()}</td>
                <td className="text-right font-medium">{d.actualCases.toLocaleString()}</td>
                <td className="text-right">{fmtPct(d.achievementPct)}</td>
                <td className="text-right">
                  {d.salesBilledKes > 0 ? `KES ${d.salesBilledKes.toLocaleString()}` : "—"}
                </td>
                <td className="text-right">
                  {d.collectionsKes > 0 ? `KES ${d.collectionsKes.toLocaleString()}` : "—"}
                </td>
                <td className="text-right font-semibold">{fmtPct(d.collectionRate)}</td>
              </tr>
            ))}
            {data.distributors.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No distributor records for this rep in this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
