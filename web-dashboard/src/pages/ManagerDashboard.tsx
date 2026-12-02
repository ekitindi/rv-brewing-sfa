import { useEffect, useState } from "react";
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
import { ActionTierBadge } from "../components/ActionTierBadge";
import KenyaMap from "../components/KenyaMap";
import KpiCard from "../components/KpiCard";
import { apiFetch } from "../lib/api";
import type {
  AchievementResponse,
  CollectionSummaryResponse,
  CompetitorIntelResponse,
  CoverageResponse,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function ManagerDashboard({ year, month }: PeriodProps) {
  const [achievement, setAchievement] = useState<AchievementResponse | null>(null);
  const [collections, setCollections] = useState<CollectionSummaryResponse | null>(null);
  const [competitors, setCompetitors] = useState<CompetitorIntelResponse | null>(null);
  const [coverage, setCoverage] = useState<CoverageResponse | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const qs = `?year=${year}&month=${month}`;
    Promise.all([
      apiFetch<AchievementResponse>(`/reports/achievement${qs}`),
      apiFetch<CollectionSummaryResponse>(`/collections/summary${qs}`),
      apiFetch<CompetitorIntelResponse>(`/reports/competitor-intel${qs}`),
      apiFetch<CoverageResponse>(`/reports/coverage${qs}`),
    ])
      .then(([achRes, colRes, compRes, covRes]) => {
        setAchievement(achRes);
        setCollections(colRes);
        setCompetitors(compRes);
        setCoverage(covRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load manager data")
      )
      .finally(() => setLoading(false));
  }, [year, month]);

  if (loading) return <div className="text-sm text-slate-600">Loading manager dashboard...</div>;
  if (error) return <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">{error}</div>;

  const allRows = achievement?.rows ?? [];
  const filteredRows = selectedRegion
    ? allRows.filter((r) => r.region === selectedRegion)
    : allRows;

  const totalTarget = filteredRows.reduce((s, r) => s + Number(r.salesTarget), 0);
  const totalActual = filteredRows.reduce((s, r) => s + Number(r.salesActual), 0);
  const teamPct = totalTarget > 0 ? totalActual / totalTarget : null;

  const filteredCoverageRows = selectedRegion
    ? (coverage?.rows ?? []).filter((r) => r.region === selectedRegion)
    : coverage?.rows ?? [];

  const chartData = filteredRows.map((r) => ({
    name: r.repName ?? r.territory ?? "Unknown",
    Target: Number(r.salesTarget),
    Actual: Number(r.salesActual),
  }));

  const sosPct = competitors?.shareOfShelf.avgSharePct ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Regional &amp; National Performance
          </h1>
          <p className="text-sm text-slate-500">
            Team targets, interactive regional drill-down, competitor shelf share, and outlet coverage
          </p>
        </div>
        {collections && <ActionTierBadge tier={collections.actionTier} />}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={selectedRegion ? `${selectedRegion} Sales` : "Team MTD Sales"}
          value={`KES ${totalActual.toLocaleString()}`}
          subtitle={`Target: KES ${totalTarget.toLocaleString()} (${fmtPct(teamPct)})`}
          accent={
            teamPct === null
              ? "default"
              : teamPct >= 0.85
              ? "emerald"
              : teamPct >= 0.7
              ? "amber"
              : "red"
          }
        />
        <KpiCard
          label="Collections"
          value={`KES ${(collections?.totalCollected ?? 0).toLocaleString()}`}
          subtitle={`Rate: ${fmtPct(collections?.collectionRate ?? null)} (${collections?.count ?? 0} payments)`}
          accent="amber"
        />
        <KpiCard
          label="Outlet Coverage"
          value={fmtPct(coverage?.summary.coveragePct ?? null)}
          subtitle={`${coverage?.summary.overdueOutlets ?? 0} overdue (>14 days)`}
          accent={(coverage?.summary.overdueOutlets ?? 0) > 0 ? "amber" : "emerald"}
        />
        <KpiCard
          label="Share of Shelf"
          value={fmtPct(sosPct)}
          subtitle={`${competitors?.shareOfShelf.totalOurFacings ?? 0} / ${competitors?.shareOfShelf.totalFacings ?? 0} facings`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <KenyaMap
          rows={allRows}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
        />

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Target vs Actual by Rep {selectedRegion ? `(${selectedRegion})` : ""}
            </h2>
          </div>
          {chartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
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
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No target rows for this selection.
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Team Roster Performance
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
              <th className="text-right">Target (KES)</th>
              <th className="text-right">Actual (KES)</th>
              <th className="text-right">Achievement</th>
              <th className="text-right">Collection Rate</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r, i) => (
              <tr key={`${r.repName ?? i}-${r.territory ?? i}`} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{r.repName ?? "—"}</td>
                <td>{r.region ?? "—"}</td>
                <td>{r.territory ?? "—"}</td>
                <td className="text-right">{Number(r.salesTarget).toLocaleString()}</td>
                <td className="text-right font-medium">{Number(r.salesActual).toLocaleString()}</td>
                <td className="text-right font-semibold">{fmtPct(r.achievementPct)}</td>
                <td className="text-right">{fmtPct(r.collectionRate)}</td>
              </tr>
            ))}
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No rep achievement rows for this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Competitor Intelligence &amp; Share of Shelf
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {competitors?.shareOfShelf.visitCount ?? 0} visits audited
            </span>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <span>Our Share of Shelf</span>
              <span className="font-semibold text-slate-900">{fmtPct(sosPct)}</span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500"
                style={{ width: `${Math.min(100, Math.round((sosPct ?? 0) * 100))}%` }}
              />
            </div>
          </div>

          {competitors && competitors.competitors.length > 0 ? (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={competitors.competitors}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="competitorBrand" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="totalFacings" name="Shelf Facings" fill="#475569" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-sm text-slate-500 py-6 text-center">
              No competitor observations logged in this period.
            </div>
          )}

          {competitors && competitors.recentObservations.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-700">Recent Field Notes</div>
              {competitors.recentObservations.slice(0, 4).map((obs, idx) => (
                <div
                  key={`${obs.visitId}-${idx}`}
                  className="text-xs text-slate-600 flex justify-between gap-2"
                >
                  <span>
                    <strong className="text-slate-800">{obs.competitorBrand}</strong> @{" "}
                    {obs.outletName} ({obs.shelfFacings} facings
                    {obs.priceObserved ? `, KES ${obs.priceObserved}` : ""})
                  </span>
                  <span className="text-slate-400 shrink-0">{obs.promoNotes ?? ""}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Outlet Coverage &amp; Visit Compliance
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">Outlet</th>
                <th>Rep</th>
                <th>Territory</th>
                <th className="text-right">Visits</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredCoverageRows.map((o) => (
                <tr key={o.outletId} className="border-b border-slate-100">
                  <td className="py-2 font-medium text-slate-900">{o.outletName}</td>
                  <td className="text-slate-600">{o.assignedRepName ?? "Unassigned"}</td>
                  <td className="text-slate-600">{o.territory}</td>
                  <td className="text-right">{o.visitsInPeriod}</td>
                  <td>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        o.overdue
                          ? "bg-red-100 text-red-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {o.overdue ? "Overdue" : "OK"}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredCoverageRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No active outlets found for this filter.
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
