import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ActionTierBadge,
  ActivityStatusBadge,
} from "../components/ActionTierBadge";
import KenyaMap from "../components/KenyaMap";
import KpiCard from "../components/KpiCard";
import { apiFetch, exportCsv } from "../lib/api";
import type {
  AchievementResponse,
  ChurnResponse,
  CollectionSummaryResponse,
  DistributorActivityStatus,
  ReportSummaryResponse,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

const PAYMENT_COLORS = ["#d97706", "#0f766e", "#475569", "#2563eb"];

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function ExecutiveDashboard({ year, month }: PeriodProps) {
  const [summary, setSummary] = useState<ReportSummaryResponse | null>(null);
  const [achievement, setAchievement] = useState<AchievementResponse | null>(null);
  const [collections, setCollections] = useState<CollectionSummaryResponse | null>(null);
  const [churn, setChurn] = useState<ChurnResponse | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [churnFilter, setChurnFilter] = useState<DistributorActivityStatus | "all">("all");
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<ReportSummaryResponse>(`/reports/summary${qs}`),
      apiFetch<AchievementResponse>(`/reports/achievement${qs}`),
      apiFetch<CollectionSummaryResponse>(`/collections/summary${qs}`),
      apiFetch<ChurnResponse>(`/reports/churn${qs}`),
    ])
      .then(([sumRes, achRes, colRes, churnRes]) => {
        setSummary(sumRes);
        setAchievement(achRes);
        setCollections(colRes);
        setChurn(churnRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load executive summary")
      )
      .finally(() => setLoading(false));
  }, [year, month]);

  async function handleLegacyExport(format: "xlsx" | "pptx") {
    setExportStatus(null);
    try {
      await apiFetch(`/reports/export/${format}`);
    } catch (err) {
      setExportStatus(
        err instanceof Error
          ? err.message
          : `Export to ${format.toUpperCase()} is not yet wired to the Python reporting service.`
      );
    }
  }

  function handleCsvExport() {
    const rows = achievement?.rows ?? [];
    exportCsv(
      `rv-brewing-achievement-${year}-${String(month).padStart(2, "0")}.csv`,
      ["Rep", "Region", "Territory", "Sales Target", "Sales Actual", "Achievement %", "Collection Rate %"],
      rows.map((r) => [
        r.repName ?? "",
        r.region ?? "",
        r.territory ?? "",
        r.salesTarget,
        r.salesActual,
        r.achievementPct !== null ? (r.achievementPct * 100).toFixed(1) : "",
        r.collectionRate !== null ? (r.collectionRate * 100).toFixed(1) : "",
      ])
    );
  }

  if (loading) return <div className="text-sm text-slate-600">Loading executive dashboard...</div>;
  if (error) return <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">{error}</div>;

  const periodChartData = summary
    ? [
        {
          period: "MTD",
          Target: summary.mtd.salesTarget,
          Actual: summary.mtd.salesActual,
        },
        {
          period: `${summary.quarter} QTD`,
          Target: summary.qtd.salesTarget,
          Actual: summary.qtd.salesActual,
        },
        {
          period: "YTD",
          Target: summary.ytd.salesTarget,
          Actual: summary.ytd.salesActual,
        },
      ]
    : [];

  const paymentData = collections
    ? [
        { name: "M-Pesa", value: collections.byPaymentMethod.mpesa },
        { name: "Bank Transfer", value: collections.byPaymentMethod.bank_transfer },
        { name: "Cheque", value: collections.byPaymentMethod.cheque },
        { name: "Cash", value: collections.byPaymentMethod.cash },
      ].filter((d) => d.value > 0)
    : [];

  const churnRows = churn?.rows ?? [];
  const activeCount = churnRows.filter((r) => r.activityStatus === "active").length;
  const atRiskCount = churnRows.filter((r) => r.activityStatus === "at_risk").length;
  const churnedCount = churnRows.filter((r) => r.activityStatus === "churned").length;

  const visibleChurn =
    churnFilter === "all"
      ? churnRows
      : churnRows.filter((r) => r.activityStatus === churnFilter);

  const baselineActual = summary?.baselinePeriod.salesActual ?? 0;
  const qtdGrowth =
    summary && baselineActual > 0
      ? (summary.qtd.salesActual - baselineActual) / baselineActual
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            C-Suite Executive Overview
          </h1>
          <p className="text-sm text-slate-500">
            Company-wide MTD / QTD / YTD performance, collections health, and distributor churn
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCsvExport}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
          >
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
          >
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={() => handleLegacyExport("xlsx")}
            className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-900 text-white"
          >
            Export XLSX
          </button>
          <button
            type="button"
            onClick={() => handleLegacyExport("pptx")}
            className="px-3 py-1.5 text-xs font-medium rounded bg-amber-600 hover:bg-amber-700 text-white"
          >
            Export PPTX
          </button>
        </div>
      </div>

      {exportStatus && (
        <div className="no-print bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded p-3 flex items-center justify-between">
          <span>{exportStatus}</span>
          <button
            type="button"
            onClick={() => setExportStatus(null)}
            className="text-xs font-semibold underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="MTD Revenue"
            value={`KES ${summary.mtd.salesActual.toLocaleString()}`}
            subtitle={`Achievement: ${fmtPct(summary.mtd.achievementPct)} of KES ${summary.mtd.salesTarget.toLocaleString()}`}
            accent={
              (summary.mtd.achievementPct ?? 0) >= 0.85
                ? "emerald"
                : (summary.mtd.achievementPct ?? 0) >= 0.7
                ? "amber"
                : "red"
            }
          />
          <KpiCard
            label={`${summary.quarter} QTD Revenue`}
            value={`KES ${summary.qtd.salesActual.toLocaleString()}`}
            subtitle={
              qtdGrowth !== null
                ? `${qtdGrowth >= 0 ? "+" : ""}${(qtdGrowth * 100).toFixed(1)}% vs ${summary.baselinePeriod.year}-${String(summary.baselinePeriod.month).padStart(2, "0")} baseline`
                : `Achievement: ${fmtPct(summary.qtd.achievementPct)}`
            }
            accent="amber"
          />
          <KpiCard
            label="YTD Revenue"
            value={`KES ${summary.ytd.salesActual.toLocaleString()}`}
            subtitle={`Target: KES ${summary.ytd.salesTarget.toLocaleString()} (${fmtPct(summary.ytd.achievementPct)})`}
          />
          <div className="bg-white rounded-lg border border-slate-200 border-l-4 border-l-amber-500 p-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Collection Health
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {fmtPct(summary.mtd.collectionRate)}
              </div>
            </div>
            <div className="mt-2">
              <ActionTierBadge tier={summary.collectionActionTier} />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Company Sales: Target vs Actual (MTD / QTD / YTD)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value: number) => `KES ${Number(value).toLocaleString()}`}
                />
                <Legend />
                <Bar dataKey="Target" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actual" fill="#d97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Collections by Payment Method
          </h2>
          {paymentData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
                  >
                    {paymentData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={PAYMENT_COLORS[idx % PAYMENT_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => `KES ${Number(value).toLocaleString()}`}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No collections recorded for this period.
            </div>
          )}
        </div>
      </div>

      <KenyaMap
        rows={achievement?.rows ?? []}
        selectedRegion={selectedRegion}
        onSelectRegion={setSelectedRegion}
      />

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Rolling 3-Month Outlet &amp; Distributor Activity (Churn Watch)
            </h2>
            <p className="text-xs text-slate-500">
              Active threshold: &ge; {churn?.activeThreshold ?? 2} active months in window
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { key: "all", label: `All (${churnRows.length})` },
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
              <th className="py-2">Outlet / Distributor</th>
              <th>Type</th>
              <th>Region</th>
              <th>Territory</th>
              <th className="text-right">Active Months</th>
              <th className="text-right">Deliveries</th>
              <th className="text-right">Collections</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {visibleChurn.map((r) => (
              <tr key={r.outletId} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{r.outletName}</td>
                <td className="capitalize text-slate-600">{r.outletType}</td>
                <td>{r.region}</td>
                <td>{r.territory}</td>
                <td className="text-right">{r.activeMonthsCount} / 3</td>
                <td className="text-right">{r.deliveryCount}</td>
                <td className="text-right">{r.collectionCount}</td>
                <td>
                  <ActivityStatusBadge status={r.activityStatus} />
                </td>
              </tr>
            ))}
            {visibleChurn.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-500">
                  No outlets match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
