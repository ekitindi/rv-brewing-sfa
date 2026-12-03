import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ActivityStatusBadge } from "../components/ActionTierBadge";
import CollectionRateTrendsCard from "../components/CollectionRateTrendsCard";
import PerformanceKpiStrip, {
  buildStripFromDistributorDetail,
} from "../components/PerformanceKpiStrip";
import VolumeTrendsCard from "../components/VolumeTrendsCard";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import { apiFetch } from "../lib/api";
import type { DistributorDetailResponse } from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

export default function DistributorDetailPage({ year, month }: PeriodProps) {
  const { distributorId } = useParams<{ distributorId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { dataVersion } = useSync();
  const [data, setData] = useState<DistributorDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!distributorId) return;
    setLoading((prev) => prev || !data);
    setError(null);
    apiFetch<DistributorDetailResponse>(
      `/reports/distributor-detail/${distributorId}?year=${year}&month=${month}`
    )
      .then((res) => setData(res))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load distributor details")
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [distributorId, year, month, dataVersion]);

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    const fallback =
      user?.role === "rep"
        ? "/rep"
        : user?.role === "regional_manager"
        ? "/manager"
        : "/executive";
    navigate(fallback);
  }

  if (loading) {
    return <div className="text-sm text-slate-600">Loading distributor details...</div>;
  }

  if (error || !data) {
    return (
      <div className="space-y-3">
        <div className="text-sm text-red-600 bg-red-50 p-4 rounded border border-red-200">
          {error ?? "Distributor not found"}
        </div>
        <button
          type="button"
          onClick={handleBack}
          className="text-sm text-amber-700 hover:underline"
        >
          ← Back
        </button>
      </div>
    );
  }

  const stripData = buildStripFromDistributorDetail(
    data,
    `${data.distributor.region} • ${data.distributor.territory}`
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="text-xs font-medium text-amber-700 hover:underline"
          >
            ← Back
          </button>
          <div className="flex flex-wrap items-center gap-2.5 mt-1">
            <h1 className="text-2xl font-bold text-slate-900">
              {data.distributor.name}
            </h1>
            <ActivityStatusBadge status={data.distributor.activityStatus} />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Region: <strong className="text-slate-700">{data.distributor.region}</strong>
            {" • "}Territory:{" "}
            <strong className="text-slate-700">{data.distributor.territory}</strong>
            {" • "}Assigned Rep:{" "}
            <strong className="text-slate-700">
              {data.distributor.assignedRepName ?? "Unassigned"}
            </strong>
            {" • "}3-Mo Activity:{" "}
            <strong className="text-slate-700">
              {data.distributor.activeMonthsCount} / 3 months
            </strong>
          </p>
        </div>
      </div>

      <PerformanceKpiStrip data={stripData} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <VolumeTrendsCard
          scopeLabel={data.distributor.name}
          points={data.volumeTrends}
        />

        <CollectionRateTrendsCard
          scopeLabel={data.distributor.name}
          points={data.collectionTrends}
        />
      </div>

      {data.repHistory.length > 0 && (
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Sales Rep Coverage History ({data.repHistory.length})
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">Sales Rep</th>
                <th>Territory</th>
                <th>First Period</th>
                <th>Latest Period</th>
                <th className="text-right">Historical Cases</th>
                <th className="text-right">Historical Collections (KES)</th>
              </tr>
            </thead>
            <tbody>
              {data.repHistory.map((h, idx) => (
                <tr key={h.repId ?? `${h.repName}-${idx}`} className="border-b border-slate-100">
                  <td className="py-2 font-medium text-slate-900">{h.repName}</td>
                  <td>{h.territoryName}</td>
                  <td>{h.firstPeriod}</td>
                  <td>{h.latestPeriod}</td>
                  <td className="text-right">{h.totalCases.toLocaleString()}</td>
                  <td className="text-right">
                    {h.totalCollectionsKes > 0
                      ? `KES ${h.totalCollectionsKes.toLocaleString()}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
