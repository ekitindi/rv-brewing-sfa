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
import { ActionTierBadge } from "../components/ActionTierBadge";
import KenyaMap from "../components/KenyaMap";
import KpiCard from "../components/KpiCard";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import type {
  AchievementResponse,
  CollectionSummaryResponse,
  CoverageResponse,
  RegionalComparisonResponse,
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
  const [achievement, setAchievement] = useState<AchievementResponse | null>(null);
  const [regionalComp, setRegionalComp] = useState<RegionalComparisonResponse | null>(null);
  const [collections, setCollections] = useState<CollectionSummaryResponse | null>(null);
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
      apiFetch<RegionalComparisonResponse>(`/reports/regional-comparison${qs}`),
      apiFetch<CollectionSummaryResponse>(`/collections/summary${qs}`),
      apiFetch<CoverageResponse>(`/reports/coverage${qs}`),
    ])
      .then(([achRes, regRes, colRes, covRes]) => {
        setAchievement(achRes);
        setRegionalComp(regRes);
        setCollections(colRes);
        setCoverage(covRes);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load manager data")
      )
      .finally(() => setLoading(false));
  }, [year, month]);

  if (loading) return <div className="text-sm text-slate-600">Loading manager dashboard...</div>;
  if (error) return <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">{error}</div>;

  const isRegionalManager = user?.role === "regional_manager";
  const allRepRows = achievement?.rows ?? [];
  const filteredRepRows =
    !isRegionalManager && selectedRegion
      ? allRepRows.filter((r) => r.region === selectedRegion)
      : allRepRows;

  const totalTarget = filteredRepRows.reduce((s, r) => s + Number(r.salesTarget), 0);
  const totalActual = filteredRepRows.reduce((s, r) => s + Number(r.salesActual), 0);
  const teamPct = totalTarget > 0 ? totalActual / totalTarget : null;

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isRegionalManager
              ? `${user?.region?.name ?? "Regional"} Performance & Peer Comparison`
              : "Regional & Team Performance"}
          </h1>
          <p className="text-sm text-slate-500">
            Sales volume in Cases, Distributor Collections in KES — click any sales rep to inspect full details
          </p>
        </div>
        {collections && <ActionTierBadge tier={collections.actionTier} />}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={
            isRegionalManager
              ? "My Region MTD Sales"
              : selectedRegion
              ? `${selectedRegion} Sales`
              : "National MTD Sales"
          }
          value={`${totalActual.toLocaleString()} cases`}
          subtitle={`Target: ${totalTarget.toLocaleString()} cases (${fmtPct(teamPct)})`}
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
          label="Collections (KES)"
          value={`KES ${(collections?.totalCollected ?? 0).toLocaleString()}`}
          subtitle={
            collections?.collectionTarget
              ? `Billed: KES ${collections.collectionTarget.toLocaleString()} (${fmtPct(collections.collectionRate)})`
              : "No billing data in period"
          }
          accent="amber"
        />
        <KpiCard
          label="Active Distributors"
          value={`${coverage?.summary.totalOutlets ?? 0}`}
          subtitle="Tracked across assigned territories"
        />
        <KpiCard
          label="Sales Reps in Scope"
          value={`${filteredRepRows.length}`}
          subtitle={
            isRegionalManager
              ? "Comparing against all 3 regions below"
              : "Click a region on map to filter"
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <KenyaMap
          rows={mapRows}
          selectedRegion={selectedRegion}
          onSelectRegion={isRegionalManager ? undefined : setSelectedRegion}
        />

        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Regional Comparison: Target vs Actual (Cases)
          </h2>
          {regionalChartData.length > 0 ? (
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

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Regional Comparison Summary
        </h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">Region</th>
              <th className="text-right">Reps</th>
              <th className="text-right">Target (Cases)</th>
              <th className="text-right">Actual (Cases)</th>
              <th className="text-right">MTD Ach %</th>
              <th className="text-right">MoM %</th>
              <th className="text-right">QTD Ach %</th>
              <th className="text-right">Collections (KES)</th>
              <th className="text-right">Col Rate</th>
            </tr>
          </thead>
          <tbody>
            {regionalComp?.regions.map((reg) => (
              <tr
                key={reg.regionId}
                className={`border-b border-slate-100 ${
                  reg.isUserRegion ? "bg-amber-50 font-semibold" : ""
                }`}
              >
                <td className="py-2 text-slate-900">
                  {reg.regionName}
                  {reg.isUserRegion && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] uppercase rounded bg-amber-200 text-amber-900">
                      Your Region
                    </span>
                  )}
                </td>
                <td className="text-right">{reg.repCount}</td>
                <td className="text-right">{reg.salesTarget.toLocaleString()}</td>
                <td className="text-right">{reg.salesActual.toLocaleString()}</td>
                <td className="text-right">{fmtPct(reg.achievementPct)}</td>
                <td className="text-right">{fmtPct(reg.momPct)}</td>
                <td className="text-right">{fmtPct(reg.qtdAchievementPct)}</td>
                <td className="text-right">
                  {reg.collectionsKes > 0 ? `KES ${reg.collectionsKes.toLocaleString()}` : "—"}
                </td>
                <td className="text-right">{fmtPct(reg.collectionRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Sales Rep Roster ({filteredRepRows.length})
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
              <th className="text-right">Collection Rate</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredRepRows.map((r, i) => (
              <tr key={r.repId ?? `${r.repName ?? i}`} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{r.repName ?? "—"}</td>
                <td>{r.region ?? "—"}</td>
                <td>{r.territory ?? "—"}</td>
                <td className="text-right">{Number(r.salesTarget).toLocaleString()}</td>
                <td className="text-right font-medium">{Number(r.salesActual).toLocaleString()}</td>
                <td className="text-right font-semibold">{fmtPct(r.achievementPct)}</td>
                <td className="text-right">{fmtPct(r.collectionRate)}</td>
                <td className="text-right">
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
            {filteredRepRows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-500">
                  No rep rows in this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
