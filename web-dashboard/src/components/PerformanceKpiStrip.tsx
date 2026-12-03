import { useState } from "react";
import { ActionTierBadge } from "./ActionTierBadge";
import KpiCard from "./KpiCard";
import type {
  CollectionActionTier,
  DistributorDetailResponse,
  MomAnomalyRep,
  MomSeverity,
  RegionalComparisonResponse,
  RegionalMetricsSummary,
  RepDetailResponse,
} from "../types/sfa";

export interface PerformanceStripData {
  scopeLabel: string;
  scopeBadge?: string | null;
  quarterLabel: string;
  mtdSalesActual: number;
  mtdSalesTarget: number;
  mtdSalesAch: number | null;
  qtdSalesActual: number;
  qtdSalesTarget: number;
  qtdSalesAch: number | null;
  ytdSalesActual: number;
  ytdSalesTarget: number;
  ytdSalesAch: number | null;
  mtdCollectionsKes: number;
  mtdBilledKes: number;
  mtdCollectionRate: number | null;
  mtdActionTier: CollectionActionTier;
  qtdCollectionsKes: number;
  qtdBilledKes: number;
  qtdCollectionRate: number | null;
  salesMomPct: number | null;
  isSalesMomAnomaly?: boolean;
  salesMomSeverity?: MomSeverity;
  salesMomReason?: string | null;
  momAnomalyReps?: MomAnomalyRep[];
  collectionRateMomPct: number | null;
  collectionRateMomPts: number | null;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

function fmtSignedPct(val: number | null): string {
  if (val === null) return "—";
  const pct = (val * 100).toFixed(1);
  return `${val >= 0 ? "+" : ""}${pct}%`;
}

function fmtSignedPts(val: number | null): string {
  if (val === null) return "—";
  const pts = (val * 100).toFixed(1);
  return `${val >= 0 ? "+" : ""}${pts} pp`;
}

function accentForPct(pct: number | null): "default" | "emerald" | "amber" | "red" {
  if (pct === null) return "default";
  if (pct >= 0.85) return "emerald";
  if (pct >= 0.7) return "amber";
  return "red";
}

export function buildStripFromRegion(
  comp: RegionalComparisonResponse,
  regionName: string | null,
  scopeBadge?: string | null
): PerformanceStripData {
  const source: RegionalMetricsSummary =
    (regionName
      ? comp.regions.find((r) => r.regionName === regionName)
      : undefined) ?? comp.global;

  return {
    scopeLabel: source.regionName,
    scopeBadge,
    quarterLabel: comp.quarter,
    mtdSalesActual: source.salesActual,
    mtdSalesTarget: source.salesTarget,
    mtdSalesAch: source.achievementPct,
    qtdSalesActual: source.qtdActual,
    qtdSalesTarget: source.qtdTarget,
    qtdSalesAch: source.qtdAchievementPct,
    ytdSalesActual: source.ytdActual,
    ytdSalesTarget: source.ytdTarget,
    ytdSalesAch: source.ytdAchievementPct,
    mtdCollectionsKes: source.collectionsKes,
    mtdBilledKes: source.salesBilledKes,
    mtdCollectionRate: source.collectionRate,
    mtdActionTier: source.actionTier,
    qtdCollectionsKes: source.qtdCollectionsKes,
    qtdBilledKes: source.qtdSalesBilledKes,
    qtdCollectionRate: source.qtdCollectionRate,
    salesMomPct: source.momPct,
    isSalesMomAnomaly: source.isMomAnomaly,
    salesMomSeverity: source.momSeverity,
    salesMomReason: source.momReason,
    momAnomalyReps: source.momAnomalyReps,
    collectionRateMomPct: source.collectionRateMomPct,
    collectionRateMomPts: source.collectionRateMomPts,
  };
}

export function buildStripFromRepDetail(
  detail: RepDetailResponse,
  scopeLabel: string,
  scopeBadge?: string | null
): PerformanceStripData {
  const { mtd, qtd, ytd } = detail.summary;
  return {
    scopeLabel,
    scopeBadge,
    quarterLabel: detail.quarter,
    mtdSalesActual: mtd.salesActual,
    mtdSalesTarget: mtd.salesTarget,
    mtdSalesAch: mtd.achievementPct,
    qtdSalesActual: qtd.salesActual,
    qtdSalesTarget: qtd.salesTarget,
    qtdSalesAch: qtd.achievementPct,
    ytdSalesActual: ytd.salesActual,
    ytdSalesTarget: ytd.salesTarget,
    ytdSalesAch: ytd.achievementPct,
    mtdCollectionsKes: mtd.collectionActual,
    mtdBilledKes: mtd.collectionTarget ?? 0,
    mtdCollectionRate: mtd.collectionRate,
    mtdActionTier: detail.summary.collectionActionTier,
    qtdCollectionsKes: qtd.collectionActual,
    qtdBilledKes: qtd.collectionTarget ?? 0,
    qtdCollectionRate: qtd.collectionRate,
    salesMomPct: detail.summary.salesMomPct ?? null,
    isSalesMomAnomaly: detail.summary.isSalesMomAnomaly,
    salesMomSeverity: detail.summary.salesMomSeverity,
    salesMomReason: detail.summary.salesMomReason,
    collectionRateMomPct: detail.summary.collectionRateMomPct ?? null,
    collectionRateMomPts: detail.summary.collectionRateMomPts ?? null,
  };
}

export function buildStripFromDistributorDetail(
  detail: DistributorDetailResponse,
  scopeBadge?: string | null
): PerformanceStripData {
  const { mtd, qtd, ytd } = detail.summary;
  return {
    scopeLabel: detail.distributor.name,
    scopeBadge,
    quarterLabel: detail.quarter,
    mtdSalesActual: mtd.salesActual,
    mtdSalesTarget: mtd.salesTarget,
    mtdSalesAch: mtd.achievementPct,
    qtdSalesActual: qtd.salesActual,
    qtdSalesTarget: qtd.salesTarget,
    qtdSalesAch: qtd.achievementPct,
    ytdSalesActual: ytd.salesActual,
    ytdSalesTarget: ytd.salesTarget,
    ytdSalesAch: ytd.achievementPct,
    mtdCollectionsKes: mtd.collectionActual,
    mtdBilledKes: mtd.collectionTarget ?? 0,
    mtdCollectionRate: mtd.collectionRate,
    mtdActionTier: detail.summary.collectionActionTier,
    qtdCollectionsKes: qtd.collectionActual,
    qtdBilledKes: qtd.collectionTarget ?? 0,
    qtdCollectionRate: qtd.collectionRate,
    salesMomPct: detail.summary.salesMomPct,
    isSalesMomAnomaly: detail.summary.isSalesMomAnomaly,
    salesMomSeverity: detail.summary.salesMomSeverity,
    salesMomReason: detail.summary.salesMomReason,
    collectionRateMomPct: detail.summary.collectionRateMomPct,
    collectionRateMomPts: detail.summary.collectionRateMomPts,
  };
}

export default function PerformanceKpiStrip({ data }: { data: PerformanceStripData }) {
  const [showAffectedReps, setShowAffectedReps] = useState(false);
  const salesMomPositive = data.salesMomPct !== null && data.salesMomPct >= 0;
  const colMomPositive =
    data.collectionRateMomPts !== null && data.collectionRateMomPts >= 0;
  const anomalyReps = data.momAnomalyReps ?? [];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">
            Showing Metrics For:
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold border border-amber-200">
            {data.scopeLabel}
          </span>
          {data.scopeBadge && (
            <span className="text-slate-500">{data.scopeBadge}</span>
          )}
        </div>
        <ActionTierBadge tier={data.mtdActionTier} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard
          label="MTD Sales (Cases)"
          value={`${data.mtdSalesActual.toLocaleString()} cases`}
          highlight={{ label: "Ach", value: fmtPct(data.mtdSalesAch) }}
          subtitle={`Target: ${data.mtdSalesTarget.toLocaleString()} cases`}
          accent={accentForPct(data.mtdSalesAch)}
        />

        <KpiCard
          label={`${data.quarterLabel} QTD Sales (Cases)`}
          value={`${data.qtdSalesActual.toLocaleString()} cases`}
          highlight={{ label: "Ach", value: fmtPct(data.qtdSalesAch) }}
          subtitle={`Target: ${data.qtdSalesTarget.toLocaleString()} cases`}
          accent={accentForPct(data.qtdSalesAch)}
        />

        <KpiCard
          label="YTD Sales (Cases)"
          value={`${data.ytdSalesActual.toLocaleString()} cases`}
          highlight={{ label: "Ach", value: fmtPct(data.ytdSalesAch) }}
          subtitle={`Target: ${data.ytdSalesTarget.toLocaleString()} cases`}
          accent={accentForPct(data.ytdSalesAch)}
        />

        <KpiCard
          label="MTD Collections (KES)"
          value={`KES ${data.mtdCollectionsKes.toLocaleString()}`}
          highlight={
            data.mtdBilledKes > 0
              ? { label: "Rate", value: fmtPct(data.mtdCollectionRate) }
              : undefined
          }
          subtitle={
            data.mtdBilledKes > 0
              ? `Billed: KES ${data.mtdBilledKes.toLocaleString()}`
              : "No billing target in month"
          }
          accent={accentForPct(data.mtdCollectionRate)}
        />

        <KpiCard
          label={`${data.quarterLabel} QTD Collections (KES)`}
          value={`KES ${data.qtdCollectionsKes.toLocaleString()}`}
          highlight={
            data.qtdBilledKes > 0
              ? { label: "Rate", value: fmtPct(data.qtdCollectionRate) }
              : undefined
          }
          subtitle={
            data.qtdBilledKes > 0
              ? `Billed: KES ${data.qtdBilledKes.toLocaleString()}`
              : "No QTD billing in period"
          }
          accent={accentForPct(data.qtdCollectionRate)}
        />

        <div
          className={`bg-white rounded-lg border border-slate-200 border-l-4 ${
            data.isSalesMomAnomaly
              ? salesMomPositive
                ? "border-l-emerald-600"
                : "border-l-red-500"
              : "border-l-slate-600"
          } p-4 shadow-sm flex flex-col justify-between`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                MoM Growth / Decline
              </div>
              {data.isSalesMomAnomaly && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                    salesMomPositive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-red-50 text-red-700 border-red-200"
                  }`}
                >
                  ±35% Swing
                </span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-slate-500">Sales (Cases)</div>
                <div
                  className={`text-lg font-bold ${
                    data.salesMomPct === null
                      ? "text-slate-400"
                      : salesMomPositive
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {fmtSignedPct(data.salesMomPct)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Collection Rate</div>
                <div
                  className={`text-lg font-bold ${
                    data.collectionRateMomPts === null
                      ? "text-slate-400"
                      : colMomPositive
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {fmtSignedPts(data.collectionRateMomPts)}
                </div>
                {data.collectionRateMomPct !== null && (
                  <div className="text-[11px] text-slate-500">
                    ({fmtSignedPct(data.collectionRateMomPct)} rel)
                  </div>
                )}
              </div>
            </div>
          </div>

          {(data.salesMomReason || anomalyReps.length > 0) && (
            <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
              {data.salesMomReason && (
                <p className="text-[11px] leading-snug text-slate-600">
                  {data.salesMomReason}
                </p>
              )}
              {anomalyReps.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAffectedReps((v) => !v)}
                    className="text-[11px] font-semibold text-amber-700 hover:underline"
                  >
                    {showAffectedReps
                      ? "Hide ±35% rep drivers"
                      : `${anomalyReps.length} rep${anomalyReps.length > 1 ? "s" : ""} with >35% MoM change ▾`}
                  </button>
                  {showAffectedReps && (
                    <ul className="mt-1.5 space-y-1 max-h-36 overflow-y-auto pr-1">
                      {anomalyReps.map((r) => (
                        <li
                          key={r.repId}
                          className="text-[11px] leading-snug bg-slate-50 rounded px-2 py-1 border border-slate-200"
                        >
                          <span className="font-semibold text-slate-800">{r.repName}</span>{" "}
                          <span
                            className={`font-semibold ${
                              r.momPct >= 0 ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            ({fmtSignedPct(r.momPct)})
                          </span>
                          <span className="text-slate-600"> — {r.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
