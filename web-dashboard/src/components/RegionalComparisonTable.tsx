import type { RegionalComparisonResponse } from "../types/sfa";

interface RegionalComparisonTableProps {
  data: RegionalComparisonResponse;
  selectedRegion: string | null;
  onSelectRegion?: (regionName: string | null) => void;
}

function fmtPct(val: number | null): string {
  return val !== null ? `${(val * 100).toFixed(1)}%` : "—";
}

export default function RegionalComparisonTable({
  data,
  selectedRegion,
  onSelectRegion,
}: RegionalComparisonTableProps) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Regional Comparison — MTD &amp; {data.quarter} QTD Sales and Collections
          </h2>
          <p className="text-xs text-slate-500">
            Sales volume in Cases • Collections in KES
          </p>
        </div>
        {selectedRegion && onSelectRegion && (
          <button
            type="button"
            onClick={() => onSelectRegion(null)}
            className="text-xs font-medium text-amber-700 hover:underline"
          >
            Show Global KPIs
          </button>
        )}
      </div>

      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
            <th className="py-2">Region</th>
            <th className="text-right">MTD Sales</th>
            <th className="text-right">MTD Ach %</th>
            <th className="text-right">QTD Sales</th>
            <th className="text-right">QTD Ach %</th>
            <th className="text-right">MTD Col (KES)</th>
            <th className="text-right">MTD Col Rate</th>
            <th className="text-right">QTD Col (KES)</th>
            <th className="text-right">QTD Col Rate</th>
          </tr>
        </thead>
        <tbody>
          {data.regions.map((reg) => {
            const isSelected = selectedRegion === reg.regionName;
            return (
              <tr
                key={reg.regionId}
                onClick={
                  onSelectRegion
                    ? () => onSelectRegion(isSelected ? null : reg.regionName)
                    : undefined
                }
                className={`border-b border-slate-100 ${
                  onSelectRegion ? "cursor-pointer hover:bg-slate-50" : ""
                } ${
                  isSelected
                    ? "bg-amber-50 font-semibold"
                    : reg.isUserRegion
                    ? "bg-amber-50/50"
                    : ""
                }`}
              >
                <td className="py-2 text-slate-900 whitespace-nowrap">
                  {reg.regionName}
                  {reg.isUserRegion && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] uppercase rounded bg-amber-200 text-amber-900">
                      Your Region
                    </span>
                  )}
                </td>
                <td className="text-right">
                  {reg.salesActual.toLocaleString()} / {reg.salesTarget.toLocaleString()}
                </td>
                <td className="text-right font-semibold">{fmtPct(reg.achievementPct)}</td>
                <td className="text-right">
                  {reg.qtdActual.toLocaleString()} / {reg.qtdTarget.toLocaleString()}
                </td>
                <td className="text-right font-semibold">{fmtPct(reg.qtdAchievementPct)}</td>
                <td className="text-right whitespace-nowrap">
                  {reg.collectionsKes > 0 ? `KES ${reg.collectionsKes.toLocaleString()}` : "—"}
                </td>
                <td className="text-right font-semibold">{fmtPct(reg.collectionRate)}</td>
                <td className="text-right whitespace-nowrap">
                  {reg.qtdCollectionsKes > 0
                    ? `KES ${reg.qtdCollectionsKes.toLocaleString()}`
                    : "—"}
                </td>
                <td className="text-right font-semibold">{fmtPct(reg.qtdCollectionRate)}</td>
              </tr>
            );
          })}

          <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
            <td className="py-2">GLOBAL TOTAL</td>
            <td className="text-right">
              {data.global.salesActual.toLocaleString()} / {data.global.salesTarget.toLocaleString()}
            </td>
            <td className="text-right">{fmtPct(data.global.achievementPct)}</td>
            <td className="text-right">
              {data.global.qtdActual.toLocaleString()} / {data.global.qtdTarget.toLocaleString()}
            </td>
            <td className="text-right">{fmtPct(data.global.qtdAchievementPct)}</td>
            <td className="text-right whitespace-nowrap">
              {data.global.collectionsKes > 0
                ? `KES ${data.global.collectionsKes.toLocaleString()}`
                : "—"}
            </td>
            <td className="text-right">{fmtPct(data.global.collectionRate)}</td>
            <td className="text-right whitespace-nowrap">
              {data.global.qtdCollectionsKes > 0
                ? `KES ${data.global.qtdCollectionsKes.toLocaleString()}`
                : "—"}
            </td>
            <td className="text-right">{fmtPct(data.global.qtdCollectionRate)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
