import { useState } from "react";
import type { AchievementRow } from "../types/sfa";

interface KenyaMapProps {
  rows: AchievementRow[];
  selectedRegion: string | null;
  onSelectRegion?: (region: string | null) => void;
  onHoverRegion?: (region: string | null) => void;
}

interface RegionSummary {
  name: string;
  salesTarget: number;
  salesActual: number;
  achievementPct: number | null;
}

function getFillColor(pct: number | null): string {
  if (pct === null) return "#cbd5e1";
  if (pct >= 0.85) return "#10b981";
  if (pct >= 0.7) return "#f59e0b";
  if (pct >= 0.5) return "#f97316";
  return "#ef4444";
}

const REGION_SHAPES: Array<{
  name: string;
  labelX: number;
  labelY: number;
  path: string;
}> = [
  {
    name: "Western Kenya",
    labelX: 88,
    labelY: 162,
    path: "M42,88 L112,72 L128,124 L118,176 L132,226 L78,242 L44,205 L36,144 Z",
  },
  {
    name: "Central",
    labelX: 170,
    labelY: 168,
    path: "M128,124 L196,112 L212,172 L198,242 L132,226 L118,176 Z",
  },
  {
    name: "Eastern Kenya",
    labelX: 256,
    labelY: 160,
    path: "M196,112 L258,74 L308,118 L316,204 L276,272 L198,242 L212,172 Z",
  },
];

export default function KenyaMap({
  rows,
  selectedRegion,
  onSelectRegion,
  onHoverRegion,
}: KenyaMapProps) {
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);

  const regionMap = new Map<string, RegionSummary>();
  for (const row of rows) {
    const regionName = row.region?.trim();
    if (!regionName) continue;
    const prev = regionMap.get(regionName) ?? {
      name: regionName,
      salesTarget: 0,
      salesActual: 0,
      achievementPct: null,
    };
    prev.salesTarget += Number(row.salesTarget);
    prev.salesActual += Number(row.salesActual);
    prev.achievementPct =
      prev.salesTarget > 0 ? prev.salesActual / prev.salesTarget : null;
    regionMap.set(regionName, prev);
  }

  const activeName = hoveredRegion ?? selectedRegion;
  const activeSummary = activeName ? regionMap.get(activeName) ?? null : null;

  const extraRegions = Array.from(regionMap.values()).filter(
    (r) => !REGION_SHAPES.some((s) => s.name === r.name)
  );

  function handleRegionClick(regionName: string) {
    if (!onSelectRegion) return;
    onSelectRegion(selectedRegion === regionName ? null : regionName);
  }

  function handleHover(regionName: string | null) {
    setHoveredRegion(regionName);
    if (onHoverRegion) onHoverRegion(regionName);
  }

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Kenya Regional Achievement Map
          </h2>
          <p className="text-xs text-slate-500">
            Hover or click a region to update the KPI cards above (Cases)
          </p>
        </div>
        {selectedRegion && onSelectRegion && (
          <button
            type="button"
            onClick={() => onSelectRegion(null)}
            className="text-xs font-medium text-amber-700 hover:text-amber-800 underline"
          >
            Reset ({selectedRegion})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
        <div className="md:col-span-3 flex justify-center">
          <svg
            viewBox="0 0 360 310"
            className="w-full max-w-[320px] h-auto select-none"
            role="img"
            aria-label="Kenya regional performance map"
          >
            <path
              d="M42,88 L112,72 L162,40 L258,74 L308,118 L316,204 L276,272 L222,292 L132,226 L78,242 L44,205 L36,144 Z"
              fill="#f8fafc"
              stroke="#cbd5e1"
              strokeWidth="1.5"
            />
            {REGION_SHAPES.map((shape) => {
              const summary = regionMap.get(shape.name);
              const pct = summary?.achievementPct ?? null;
              const isSelected = selectedRegion === shape.name;
              const isHovered = hoveredRegion === shape.name;

              return (
                <g
                  key={shape.name}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => handleHover(shape.name)}
                  onMouseLeave={() => handleHover(null)}
                  onClick={() => handleRegionClick(shape.name)}
                >
                  <path
                    d={shape.path}
                    fill={getFillColor(pct)}
                    fillOpacity={isSelected || isHovered ? 0.95 : 0.8}
                    stroke={isSelected ? "#0f172a" : "#ffffff"}
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  <text
                    x={shape.labelX}
                    y={shape.labelY - 6}
                    textAnchor="middle"
                    className="fill-slate-900 font-semibold text-[11px] pointer-events-none"
                  >
                    {shape.name.replace(" Kenya", "")}
                  </text>
                  <text
                    x={shape.labelX}
                    y={shape.labelY + 10}
                    textAnchor="middle"
                    className="fill-slate-950 font-bold text-[12px] pointer-events-none"
                  >
                    {pct !== null ? `${(pct * 100).toFixed(0)}%` : "—"}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="md:col-span-2 space-y-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            {activeName ? (
              <>
                <div className="font-semibold text-slate-900">{activeName}</div>
                {activeSummary ? (
                  <dl className="mt-2 space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <dt>Target:</dt>
                      <dd className="font-medium text-slate-900">
                        {activeSummary.salesTarget.toLocaleString()} cases
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Actual:</dt>
                      <dd className="font-medium text-slate-900">
                        {activeSummary.salesActual.toLocaleString()} cases
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Achievement:</dt>
                      <dd className="font-bold text-slate-900">
                        {activeSummary.achievementPct !== null
                          ? `${(activeSummary.achievementPct * 100).toFixed(1)}%`
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="mt-1 text-slate-500">No targets in period</div>
                )}
              </>
            ) : (
              <div className="text-slate-500">
                Hover or click a region on the map to inspect target vs actual.
              </div>
            )}
          </div>

          <div className="space-y-1.5 text-slate-600">
            <div className="font-medium text-slate-700">Achievement Scale</div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
              <span>85%+ (On track)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
              <span>70% – 84% (Monitor)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-orange-500 inline-block" />
              <span>50% – 69% (At risk)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-red-500 inline-block" />
              <span>&lt;50% (Critical)</span>
            </div>
          </div>

          {extraRegions.length > 0 && (
            <div className="pt-2 border-t border-slate-200 space-y-1">
              <div className="font-medium text-slate-700">Other Regions</div>
              {extraRegions.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  onClick={() => handleRegionClick(r.name)}
                  onMouseEnter={() => handleHover(r.name)}
                  onMouseLeave={() => handleHover(null)}
                  className="w-full flex justify-between text-left px-2 py-1 rounded hover:bg-slate-100"
                >
                  <span>{r.name}</span>
                  <span className="font-semibold">
                    {r.achievementPct !== null
                      ? `${(r.achievementPct * 100).toFixed(0)}%`
                      : "—"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
