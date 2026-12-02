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
import { apiFetch } from "../lib/api";
import type {
  CoverageResponse,
  ReportSummaryResponse,
  SkuSellthroughResponse,
  VisitRecord,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function RepDashboard({ year, month }: PeriodProps) {
  const [summary, setSummary] = useState<ReportSummaryResponse | null>(null);
  const [skus, setSkus] = useState<SkuSellthroughResponse | null>(null);
  const [coverage, setCoverage] = useState<CoverageResponse | null>(null);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<ReportSummaryResponse>(`/reports/summary${qs}`),
      apiFetch<SkuSellthroughResponse>(`/reports/sku-sellthrough${qs}`),
      apiFetch<CoverageResponse>(`/reports/coverage${qs}`),
      apiFetch<VisitRecord[]>(`/visits?limit=15`),
    ])
      .then(([sumRes, skuRes, covRes, visitsRes]) => {
        setSummary(sumRes);
        setSkus(skuRes);
        setCoverage(covRes);
        setVisits(visitsRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load rep dashboard")
      )
      .finally(() => setLoading(false));
  }, [year, month]);

  if (loading) return <div className="text-sm text-slate-600">Loading rep dashboard...</div>;
  if (error) return <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">{error}</div>;

  const mtdPct = summary?.mtd.achievementPct ?? null;
  const mtdAccent =
    mtdPct === null ? "default" : mtdPct >= 0.85 ? "emerald" : mtdPct >= 0.7 ? "amber" : "red";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Rep Performance</h1>
          <p className="text-sm text-slate-500">
            Personal targets, SKU sell-through, recent visits, and outlet coverage
          </p>
        </div>
        {summary && <ActionTierBadge tier={summary.collectionActionTier} />}
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="MTD Sales"
            value={`KES ${summary.mtd.salesActual.toLocaleString()}`}
            subtitle={`Target: KES ${summary.mtd.salesTarget.toLocaleString()} (${fmtPct(summary.mtd.achievementPct)})`}
            accent={mtdAccent}
          />
          <KpiCard
            label={`${summary.quarter} QTD Sales`}
            value={`KES ${summary.qtd.salesActual.toLocaleString()}`}
            subtitle={`Target: KES ${summary.qtd.salesTarget.toLocaleString()} (${fmtPct(summary.qtd.achievementPct)})`}
            accent="amber"
          />
          <KpiCard
            label="YTD Sales"
            value={`KES ${summary.ytd.salesActual.toLocaleString()}`}
            subtitle={`Achievement: ${fmtPct(summary.ytd.achievementPct)}`}
          />
          <KpiCard
            label="Outlet Coverage"
            value={fmtPct(coverage?.summary.coveragePct ?? null)}
            subtitle={`${coverage?.summary.visitedInPeriod ?? 0} of ${coverage?.summary.totalOutlets ?? 0} outlets visited`}
            accent={(coverage?.summary.overdueOutlets ?? 0) > 0 ? "amber" : "emerald"}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            SKU Sell-Through (KES Value)
          </h2>
          {skus && skus.rows.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skus.rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="skuName" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number) => `KES ${Number(value).toLocaleString()}`}
                  />
                  <Bar dataKey="totalValue" name="Revenue (KES)" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500">
              No deliveries recorded for this period.
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            SKU Breakdown
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">SKU</th>
                <th>Code</th>
                <th className="text-right">Volume</th>
                <th className="text-right">Value (KES)</th>
              </tr>
            </thead>
            <tbody>
              {skus?.rows.map((s) => (
                <tr key={s.skuId} className="border-b border-slate-100">
                  <td className="py-2 font-medium text-slate-900">{s.skuName}</td>
                  <td className="text-slate-500">{s.skuCode ?? "—"}</td>
                  <td className="text-right">
                    {s.totalBoxes.toLocaleString()} {s.uom}
                  </td>
                  <td className="text-right font-medium">
                    {s.totalValue.toLocaleString()}
                  </td>
                </tr>
              ))}
              {(!skus || skus.rows.length === 0) && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    No SKU deliveries in this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Assigned Outlet Coverage
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">Outlet</th>
                <th>Territory</th>
                <th>Last Visit</th>
                <th className="text-right">Visits</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {coverage?.rows.map((o) => (
                <tr key={o.outletId} className="border-b border-slate-100">
                  <td className="py-2 font-medium text-slate-900">{o.outletName}</td>
                  <td className="text-slate-600">{o.territory}</td>
                  <td className="text-slate-600">
                    {o.lastVisitAt ? new Date(o.lastVisitAt).toLocaleDateString() : "Never"}
                  </td>
                  <td className="text-right">{o.visitsInPeriod}</td>
                  <td>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        o.overdue
                          ? "bg-red-100 text-red-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {o.overdue ? "Overdue (>14d)" : "Covered"}
                    </span>
                  </td>
                </tr>
              ))}
              {(!coverage || coverage.rows.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No assigned outlets found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Recent Visits
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">Date</th>
                <th>Outlet</th>
                <th className="text-right">Delivery (KES)</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {visits.map((v) => {
                const total = v.deliveries.reduce(
                  (sum, d) => sum + Number(d.lineTotal),
                  0
                );
                return (
                  <tr key={v.id} className="border-b border-slate-100">
                    <td className="py-2 text-slate-600 whitespace-nowrap">
                      {new Date(v.visitDatetime).toLocaleDateString()}
                    </td>
                    <td className="font-medium text-slate-900">{v.outlet.name}</td>
                    <td className="text-right font-medium">
                      {total.toLocaleString()}
                    </td>
                    <td className="text-slate-600 max-w-xs truncate">
                      {v.generalComments ?? "—"}
                    </td>
                  </tr>
                );
              })}
              {visits.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    No visits logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
