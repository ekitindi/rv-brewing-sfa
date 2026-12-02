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
import KpiCard from "../components/KpiCard";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import { apiFetch, exportCsv } from "../lib/api";
import type { AppraisalEntityRow, AppraisalsResponse } from "../types/sfa";

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

function RatingBadge({ rating }: { rating: string }) {
  const cls =
    rating === "Exceeds" || rating === "Outstanding"
      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
      : rating.startsWith("Meets")
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : rating === "Below Expectations"
      ? "bg-orange-100 text-orange-800 border-orange-200"
      : "bg-red-100 text-red-800 border-red-200";

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}
    >
      {rating}
    </span>
  );
}

function AppraisalScoreTable({
  title,
  rows,
  showRegionColumns,
}: {
  title: string;
  rows: AppraisalEntityRow[];
  showRegionColumns: boolean;
}) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
      <h2 className="text-sm font-semibold text-slate-900 mb-3">
        {title} ({rows.length})
      </h2>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
            <th className="py-2">Name</th>
            {showRegionColumns && (
              <>
                <th>Region</th>
                <th>Territory</th>
              </>
            )}
            <th className="text-right">Sales (Cases)</th>
            <th className="text-right">Sales Ach %</th>
            <th className="text-right">Sales Pts (/32.5)</th>
            <th className="text-right">Col Rate</th>
            <th className="text-right">Col Pts (/32.5)</th>
            <th className="text-right">Outlet Growth</th>
            <th className="text-right">Outlet Pts (/15)</th>
            <th className="text-right">Total (/80)</th>
            <th>Overall Rating</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? `${r.name}-${i}`} className="border-b border-slate-100">
              <td className="py-2 font-medium text-slate-900 whitespace-nowrap">{r.name}</td>
              {showRegionColumns && (
                <>
                  <td className="text-slate-600">{r.region ?? "—"}</td>
                  <td className="text-slate-600">{r.territory ?? "—"}</td>
                </>
              )}
              <td className="text-right whitespace-nowrap">
                {r.salesActual.toLocaleString()} / {r.salesTarget.toLocaleString()}
              </td>
              <td className="text-right">{fmtPct(r.salesAchievementPct)}</td>
              <td className="text-right font-semibold">{r.salesPoints.toFixed(1)}</td>
              <td className="text-right">{fmtPct(r.collectionRate)}</td>
              <td className="text-right font-semibold">{r.collectionPoints.toFixed(1)}</td>
              <td className="text-right whitespace-nowrap">
                {r.priorActiveOutlets === 0 && r.currActiveOutlets > 0
                  ? `${r.currActiveOutlets} active (New)`
                  : `${r.currActiveOutlets} vs ${r.priorActiveOutlets} (${fmtPct(r.outletGrowthPct)})`}
              </td>
              <td className="text-right font-semibold">{r.outletPoints}</td>
              <td className="text-right font-bold text-slate-900">
                {r.totalScore.toFixed(1)} ({(r.scorePct * 100).toFixed(0)}%)
              </td>
              <td>
                <RatingBadge rating={r.overallRating} />
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={showRegionColumns ? 12 : 10} className="py-6 text-center text-slate-500">
                No appraisal records available for this period.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function AppraisalsPage() {
  const { user } = useAuth();
  const { dataVersion } = useSync();
  const [periodType, setPeriodType] = useState<"quarterly" | "yearly">("quarterly");
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedQuarter, setSelectedQuarter] = useState<number | null>(null);
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [data, setData] = useState<AppraisalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading((prev) => prev || !data);
    setError(null);
    const params = new URLSearchParams({ periodType });
    if (selectedYear !== null) params.set("year", String(selectedYear));
    if (periodType === "quarterly" && selectedQuarter !== null) {
      params.set("quarter", String(selectedQuarter));
    }

    apiFetch<AppraisalsResponse>(`/reports/appraisals?${params.toString()}`)
      .then((res) => {
        setData(res);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load appraisals")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodType, selectedYear, selectedQuarter, dataVersion]);

  function handlePeriodTypeChange(nextType: "quarterly" | "yearly") {
    setPeriodType(nextType);
    setSelectedYear(null);
    setSelectedQuarter(null);
  }

  function handleExportCsv() {
    if (!data) return;
    const rows = [
      ...(data.national ? [data.national] : []),
      ...data.regions,
      ...data.reps,
    ];
    exportCsv(
      `rv-brewing-appraisal-${data.selectedPeriod.label.replace(/\s+/g, "-")}.csv`,
      [
        "Entity",
        "Region",
        "Territory",
        "Sales Actual (Cases)",
        "Sales Target (Cases)",
        "Sales Ach %",
        "Sales Pts (/32.5)",
        "Collection Rate %",
        "Collection Pts (/32.5)",
        "Curr Active Outlets",
        "Prior Active Outlets",
        "Outlet Pts (/15)",
        "Total Score (/80)",
        "Overall Rating",
      ],
      rows.map((r) => [
        r.name,
        r.region ?? "",
        r.territory ?? "",
        r.salesActual,
        r.salesTarget,
        r.salesAchievementPct !== null ? (r.salesAchievementPct * 100).toFixed(1) : "",
        r.salesPoints,
        r.collectionRate !== null ? (r.collectionRate * 100).toFixed(1) : "",
        r.collectionPoints,
        r.currActiveOutlets,
        r.priorActiveOutlets,
        r.outletPoints,
        r.totalScore,
        r.overallRating,
      ])
    );
  }

  if (loading && !data) {
    return <div className="text-sm text-slate-600">Loading appraisals...</div>;
  }
  if (error) {
    return (
      <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">
        {error}
      </div>
    );
  }
  if (!data) return null;

  const isExecutive =
    user?.role === "csuite" ||
    user?.role === "national_manager" ||
    user?.role === "admin";

  const filteredReps =
    regionFilter === "all"
      ? data.reps
      : data.reps.filter((r) => r.region === regionFilter);

  const historyByType = data.history.filter((h) => h.periodType === periodType);
  const historyChartData = [...historyByType]
    .reverse()
    .map((h) => ({
      label: h.label,
      score: h.totalScore,
    }));

  const primaryScorecard =
    data.national ??
    (user?.role === "regional_manager" ? data.regions[0] : data.reps[0]) ??
    null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Performance Appraisals — {data.selectedPeriod.label}
          </h1>
          <p className="text-sm text-slate-500">
            Quarterly and yearly appraisals using the 80-point KPI rubric (Sales /32.5, Collections /32.5, Active Outlet Growth /15)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden text-xs font-medium">
            <button
              type="button"
              onClick={() => handlePeriodTypeChange("quarterly")}
              className={`px-3 py-1.5 ${
                periodType === "quarterly"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              Quarterly
            </button>
            <button
              type="button"
              onClick={() => handlePeriodTypeChange("yearly")}
              className={`px-3 py-1.5 ${
                periodType === "yearly"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              Yearly
            </button>
          </div>

          {periodType === "quarterly" ? (
            <select
              value={`${data.selectedPeriod.year}-Q${data.selectedPeriod.quarter}`}
              onChange={(e) => {
                const [y, q] = e.target.value.split("-Q");
                setSelectedYear(Number(y));
                setSelectedQuarter(Number(q));
              }}
              className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white font-medium"
            >
              {data.availableQuarters.map((q) => (
                <option key={q.label} value={`${q.year}-Q${q.quarter}`}>
                  {q.label} {q.isComplete ? "" : "(Partial)"}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={data.selectedPeriod.year}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setSelectedQuarter(null);
              }}
              className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white font-medium"
            >
              {data.availableYears.map((y) => (
                <option key={y.year} value={y.year}>
                  {y.label} ({y.monthsPresent.length} mo)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
          >
            Download CSV
          </button>
        </div>
      </div>

      {!data.selectedPeriod.isComplete && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded p-3">
          Note: {data.selectedPeriod.label} is currently a partial period based on months available in the dataset.
        </div>
      )}

      {primaryScorecard && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label={`${primaryScorecard.name} — Total Score`}
            value={`${primaryScorecard.totalScore.toFixed(1)} / ${primaryScorecard.maxScore}`}
            subtitle={`Overall: ${primaryScorecard.overallRating} (${(primaryScorecard.scorePct * 100).toFixed(0)}%)`}
            accent={
              primaryScorecard.scorePct >= 0.9
                ? "emerald"
                : primaryScorecard.scorePct >= 0.75
                ? "amber"
                : "red"
            }
          />
          <KpiCard
            label="Sales KPI Score"
            value={`${primaryScorecard.salesPoints.toFixed(1)} / 32.5`}
            subtitle={`${primaryScorecard.salesActual.toLocaleString()} / ${primaryScorecard.salesTarget.toLocaleString()} cases (${fmtPct(primaryScorecard.salesAchievementPct)})`}
          />
          <KpiCard
            label="Collections Score"
            value={`${primaryScorecard.collectionPoints.toFixed(1)} / 32.5`}
            subtitle={`Rate: ${fmtPct(primaryScorecard.collectionRate)} (${primaryScorecard.collectionRating})`}
          />
          <KpiCard
            label="Active Outlet Growth"
            value={`${primaryScorecard.outletPoints} / 15`}
            subtitle={`${primaryScorecard.currActiveOutlets} active vs ${primaryScorecard.priorActiveOutlets} prior (${primaryScorecard.outletRating})`}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Historical {periodType === "quarterly" ? "Quarterly" : "Yearly"} Appraisal Trend (/80)
          </h2>
          {historyChartData.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 80]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => `${Number(v).toFixed(1)} / 80`} />
                  <Bar dataKey="score" name="Appraisal Score" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500">
              No historical appraisals yet.
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Previous Quarterly &amp; Yearly Appraisals
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">Period</th>
                <th>Type</th>
                <th className="text-right">Sales Ach %</th>
                <th className="text-right">Col Rate</th>
                <th className="text-right">Score</th>
                <th>Rating</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr
                  key={`${h.periodType}-${h.label}`}
                  onClick={() => {
                    setPeriodType(h.periodType);
                    setSelectedYear(h.year);
                    setSelectedQuarter(h.quarter);
                  }}
                  className="border-b border-slate-100 cursor-pointer hover:bg-slate-50"
                >
                  <td className="py-2 font-medium text-slate-900">
                    {h.label}
                    {!h.isComplete && (
                      <span className="ml-1.5 text-[10px] text-slate-400">(partial)</span>
                    )}
                  </td>
                  <td className="capitalize text-xs text-slate-600">{h.periodType}</td>
                  <td className="text-right">{fmtPct(h.salesAchievementPct)}</td>
                  <td className="text-right">{fmtPct(h.collectionRate)}</td>
                  <td className="text-right font-semibold">
                    {h.totalScore.toFixed(1)} / {h.maxScore}
                  </td>
                  <td>
                    <RatingBadge rating={h.overallRating} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data.regions.length > 0 && (
        <AppraisalScoreTable
          title={isExecutive ? "Regional Appraisals" : "My Region Appraisal"}
          rows={data.regions}
          showRegionColumns={false}
        />
      )}

      <div className="space-y-3">
        {isExecutive && data.regions.length > 1 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-medium text-slate-600">Filter Reps by Region:</span>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="border border-slate-300 rounded px-2.5 py-1 bg-white"
            >
              <option value="all">All Regions</option>
              {data.regions.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <AppraisalScoreTable
          title={
            user?.role === "rep"
              ? "My Personal Appraisal Breakdown"
              : "Sales Rep Appraisals"
          }
          rows={filteredReps}
          showRegionColumns
        />
      </div>
    </div>
  );
}
