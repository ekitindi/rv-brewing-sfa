import { ActionTierBadge } from "./ActionTierBadge";
import KpiCard from "./KpiCard";
import type {
  CollectionActionTier,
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
    collectionRateMomPct: detail.summary.collectionRateMomPct ?? null,
    collectionRateMomPts: detail.summary.collectionRateMomPts ?? null,
  };
}

export default function PerformanceKpiStrip({ data }: { data: PerformanceStripData }) {
  const salesMomPositive = data.salesMomPct !== null && data.salesMomPct >= 0;
  const colMomPositive =
    data.collectionRateMomPts !== null && data.collectionRateMomPts >= 0;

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
          subtitle={`Target: ${data.mtdSalesTarget.toLocaleString()} cases • Ach: ${fmtPct(data.mtdSalesAch)}`}
          accent={accentForPct(data.mtdSalesAch)}
        />

        <KpiCard
          label={`${data.quarterLabel} QTD Sales (Cases)`}
          value={`${data.qtdSalesActual.toLocaleString()} cases`}
          subtitle={`Target: ${data.qtdSalesTarget.toLocaleString()} cases • Ach: ${fmtPct(data.qtdSalesAch)}`}
          accent={accentForPct(data.qtdSalesAch)}
        />

        <KpiCard
          label="YTD Sales (Cases)"
          value={`${data.ytdSalesActual.toLocaleString()} cases`}
          subtitle={`Target: ${data.ytdSalesTarget.toLocaleString()} cases • Ach: ${fmtPct(data.ytdSalesAch)}`}
          accent={accentForPct(data.ytdSalesAch)}
        />

        <KpiCard
          label="MTD Collections (KES)"
          value={`KES ${data.mtdCollectionsKes.toLocaleString()}`}
          subtitle={
            data.mtdBilledKes > 0
              ? `Billed: KES ${data.mtdBilledKes.toLocaleString()} • Rate: ${fmtPct(data.mtdCollectionRate)}`
              : "No billing target in month"
          }
          accent={accentForPct(data.mtdCollectionRate)}
        />

        <KpiCard
          label={`${data.quarterLabel} QTD Collections (KES)`}
          value={`KES ${data.qtdCollectionsKes.toLocaleString()}`}
          subtitle={
            data.qtdBilledKes > 0
              ? `Billed: KES ${data.qtdBilledKes.toLocaleString()} • Rate: ${fmtPct(data.qtdCollectionRate)}`
              : "No QTD billing in period"
          }
          accent={accentForPct(data.qtdCollectionRate)}
        />

        <div className="bg-white rounded-lg border border-slate-200 border-l-4 border-l-slate-600 p-4 shadow-sm flex flex-col justify-between">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            MoM Growth / Decline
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
      </div>
    </div>
  );
}
