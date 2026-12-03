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
import { ActivityStatusBadge } from "../components/ActionTierBadge";
import CollectionRateTrendsCard from "../components/CollectionRateTrendsCard";
import KenyaMap from "../components/KenyaMap";
import PerformanceKpiStrip, {
  buildStripFromRegion,
} from "../components/PerformanceKpiStrip";
import RegionalComparisonTable from "../components/RegionalComparisonTable";
import VolumeTrendsCard from "../components/VolumeTrendsCard";
import { useSync } from "../context/SyncContext";
import { apiDownload, apiFetch, exportCsv } from "../lib/api";
import type {
  AchievementResponse,
  ChurnResponse,
  DistributorActivityStatus,
  RegionalComparisonResponse,
  ReportSummaryResponse,
  SkuSellthroughResponse,
  VolumeTrendsResponse,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function ExecutiveDashboard({ year, month }: PeriodProps) {
  const { dataVersion } = useSync();
  const [summary, setSummary] = useState<ReportSummaryResponse | null>(null);
  const [achievement, setAchievement] = useState<AchievementResponse | null>(null);
  const [regionalComp, setRegionalComp] = useState<RegionalComparisonResponse | null>(null);
  const [skus, setSkus] = useState<SkuSellthroughResponse | null>(null);
  const [churn, setChurn] = useState<ChurnResponse | null>(null);
  const [volumeTrends, setVolumeTrends] = useState<VolumeTrendsResponse | null>(null);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [churnFilter, setChurnFilter] = useState<DistributorActivityStatus | "all">("all");
  const [exporting, setExporting] = useState<"xlsx" | "pptx" | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading((prev) => prev || !summary);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<ReportSummaryResponse>(`/reports/summary${qs}`),
      apiFetch<AchievementResponse>(`/reports/achievement${qs}`),
      apiFetch<RegionalComparisonResponse>(`/reports/regional-comparison${qs}`),
      apiFetch<ChurnResponse>(`/reports/churn${qs}`),
    ])
      .then(([sumRes, achRes, regRes, churnRes]) => {
        setSummary(sumRes);
        setAchievement(achRes);
        setRegionalComp(regRes);
        setChurn(churnRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load executive summary")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, dataVersion]);

  useEffect(() => {
    let active = true;
    const regionQs = selectedRegion ? `&region=${encodeURIComponent(selectedRegion)}` : "";
    const qs = `?year=${year}&month=${month}${regionQs}`;
    setTrendsLoading(true);
    Promise.all([
      apiFetch<SkuSellthroughResponse>(`/reports/sku-sellthrough${qs}`),
      apiFetch<VolumeTrendsResponse>(`/reports/volume-trends${qs}`),
    ])
      .then(([skuRes, trendRes]) => {
        if (!active) return;
        setSkus(skuRes);
        setVolumeTrends(trendRes);
      })
      .catch(() => {
        // Keep previous SKU/trend data if a transient reload fails.
      })
      .finally(() => {
        if (active) setTrendsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, month, selectedRegion, dataVersion]);

  async function handlePythonExport(format: "xlsx" | "pptx") {
    setExportStatus(null);
    setExporting(format);
    try {
      await apiDownload(
        `/reports/export/${format}?year=${year}&month=${month}`,
        `Sales_Report_${year}_${month}.${format}`
      );
      setExportStatus(
        `Downloaded ${format.toUpperCase()} report for ${year}-${String(month).padStart(2, "0")}.`
      );
    } catch (err) {
      setExportStatus(
        err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`
      );
    } finally {
      setExporting(null);
    }
  }

  function handleCsvExport() {
    const rows = achievement?.rows ?? [];
    exportCsv(
      `rv-brewing-achievement-${year}-${String(month).padStart(2, "0")}.csv`,
      [
        "Rep",
        "Region",
        "Territory",
        "Target (Cases)",
        "Actual (Cases)",
        "Achievement %",
        "Collection Rate %",
      ],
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

  if (loading) {
    return <div className="text-sm text-slate-600">Loading executive dashboard...</div>;
  }
  if (error) {
    return (
      <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">
        {error}
      </div>
    );
  }

  const activeRegionName = hoveredRegion ?? selectedRegion;
  const scopeBadge = hoveredRegion
    ? "(Hover preview — release or click to lock)"
    : selectedRegion
    ? "(Selected region — click Reset to view Global)"
    : "(Company-wide Global Totals)";

  const stripData = regionalComp
    ? buildStripFromRegion(regionalComp, activeRegionName, scopeBadge)
    : null;

  const periodChartData = stripData
    ? [
        { period: "MTD", Target: stripData.mtdSalesTarget, Actual: stripData.mtdSalesActual },
        {
          period: `${stripData.quarterLabel} QTD`,
          Target: stripData.qtdSalesTarget,
          Actual: stripData.qtdSalesActual,
        },
        { period: "YTD", Target: stripData.ytdSalesTarget, Actual: stripData.ytdSalesActual },
      ]
    : summary
    ? [
        { period: "MTD", Target: summary.mtd.salesTarget, Actual: summary.mtd.salesActual },
        {
          period: `${summary.quarter} QTD`,
          Target: summary.qtd.salesTarget,
          Actual: summary.qtd.salesActual,
        },
        { period: "YTD", Target: summary.ytd.salesTarget, Actual: summary.ytd.salesActual },
      ]
    : [];

  const mapRows = (regionalComp?.regions ?? []).map((reg) => ({
    region: reg.regionName,
    salesTarget: reg.salesTarget,
    salesActual: reg.salesActual,
    achievementPct: reg.achievementPct,
    collectionRate: reg.collectionRate,
  }));

  const repRows = selectedRegion
    ? (achievement?.rows ?? []).filter((r) => r.region === selectedRegion)
    : achievement?.rows ?? [];

  const allChurnRows = churn?.rows ?? [];
  const churnRows = selectedRegion
    ? allChurnRows.filter((r) => r.region === selectedRegion)
    : allChurnRows;
  const activeCount = churnRows.filter((r) => r.activityStatus === "active").length;
  const atRiskCount = churnRows.filter((r) => r.activityStatus === "at_risk").length;
  const churnedCount = churnRows.filter((r) => r.activityStatus === "churned").length;
  const visibleChurn =
    churnFilter === "all"
      ? churnRows
      : churnRows.filter((r) => r.activityStatus === churnFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Global &amp; Executive Overview
          </h1>
          <p className="text-sm text-slate-500">
            Hover or click any region on the map to update MTD, QTD, YTD, MoM, and Collections KPIs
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
            disabled={exporting !== null}
            onClick={() => void handlePythonExport("xlsx")}
            className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-900 text-white disabled:opacity-50"
          >
            {exporting === "xlsx" ? "Generating XLSX..." : "Export XLSX"}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handlePythonExport("pptx")}
            className="px-3 py-1.5 text-xs font-medium rounded bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
          >
            {exporting === "pptx" ? "Generating PPTX..." : "Export PPTX"}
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
              {activeRegionName ? `${activeRegionName} Sales` : "Company Sales"}: Target vs Actual (Cases)
            </h2>
            {activeRegionName && (
              <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                {activeRegionName}
              </span>
            )}
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodChartData}>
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
        </div>
      </div>

      <VolumeTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? selectedRegion ?? "Global"}
        points={volumeTrends?.points ?? []}
        loading={trendsLoading && !volumeTrends}
      />

      <CollectionRateTrendsCard
        scopeLabel={volumeTrends?.scopeLabel ?? selectedRegion ?? "Global"}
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

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Top SKUs Sold (Cases)
          </h2>
          {selectedRegion && (
            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
              Filtered: {selectedRegion}
            </span>
          )}
        </div>
        {skus && skus.rows.some((s) => s.totalBoxes > 0) ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skus.rows.filter((s) => s.totalBoxes > 0).slice(0, 11)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="skuName" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value: number) => `${Number(value).toLocaleString()} cases`}
                />
                <Bar dataKey="totalBoxes" name="Volume (Cases)" fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-48 flex items-center justify-center text-sm text-slate-500">
            No SKU volumes recorded for this period.
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Sales Rep Drill-Down ({repRows.length})
          </h2>
          {selectedRegion && (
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
              <th className="text-right">Ach %</th>
              <th className="text-right">MoM %</th>
              <th className="text-right">Col Rate</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {repRows.map((r, i) => (
              <tr key={r.repId ?? `${r.repName ?? i}`} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{r.repName ?? "—"}</td>
                <td className="py-2">{r.region ?? "—"}</td>
                <td className="py-2">{r.territory ?? "—"}</td>
                <td className="py-2 text-right">{r.salesTarget.toLocaleString()}</td>
                <td className="py-2 text-right font-medium">{r.salesActual.toLocaleString()}</td>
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
                <td className="py-2 text-right">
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
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Rolling 3-Month Distributor Activity (Churn Watch)
              </h2>
              {selectedRegion && (
                <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                  Filtered: {selectedRegion}
                </span>
              )}
            </div>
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
              <th className="py-2">Distributor / Outlet</th>
              <th>Region</th>
              <th>Territory</th>
              <th className="text-right">Active Months</th>
              <th>Status</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {visibleChurn.slice(0, 50).map((r) => (
              <tr key={r.outletId} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">
                  <Link
                    to={`/distributor/${r.outletId}`}
                    className="hover:text-amber-700 hover:underline"
                  >
                    {r.outletName}
                  </Link>
                </td>
                <td>{r.region}</td>
                <td>{r.territory}</td>
                <td className="text-right">{r.activeMonthsCount} / 3</td>
                <td>
                  <ActivityStatusBadge status={r.activityStatus} />
                </td>
                <td className="text-right whitespace-nowrap">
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
                <td colSpan={6} className="py-6 text-center text-slate-500">
                  No distributors match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
