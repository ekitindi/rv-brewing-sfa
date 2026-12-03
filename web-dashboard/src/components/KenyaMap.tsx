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

function getTextColorClass(pct: number | null): string {
  if (pct === null) return "text-slate-600";
  if (pct >= 0.85) return "text-emerald-700";
  if (pct >= 0.7) return "text-amber-700";
  if (pct >= 0.5) return "text-orange-600";
  return "text-red-600";
}

// Geographic Kenya outline divided cleanly along shared regional borders (viewBox 0 0 360 400).
const KENYA_BORDER_PATH =
  "M38,37 L86,30 L105,40 L130,44 L186,77 L218,70 L259,59 L329,62 L296,102 L296,204 L316,264 L292,286 L263,320 L247,351 L230,373 L175,327 L141,296 L102,265 L83,258 L38,240 L64,207 L38,200 L59,163 L73,113 Z";

const REGION_SHAPES: Array<{
  name: string;
  labelX: number;
  labelY: number;
  path: string;
}> = [
  {
    name: "Western Kenya",
    labelX: 83,
    labelY: 185,
    path: "M38,37 L86,30 L105,40 L116,74 L120,126 L124,174 L122,226 L102,265 L83,258 L38,240 L64,207 L38,200 L59,163 L73,113 Z",
  },
  {
    name: "Central",
    labelX: 168,
    labelY: 146,
    path: "M105,40 L130,44 L186,77 L218,70 L214,124 L210,168 L198,206 L176,222 L144,230 L122,226 L124,174 L120,126 L116,74 Z",
  },
  {
    name: "Eastern Kenya",
    labelX: 256,
    labelY: 196,
    path: "M218,70 L259,59 L329,62 L296,102 L296,204 L316,264 L292,286 L263,320 L247,351 L230,373 L175,327 L141,296 L102,265 L122,226 L144,230 L176,222 L198,206 L210,168 L214,124 Z",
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
  let globalTarget = 0;
  let globalActual = 0;

  for (const row of rows) {
    const t = Number(row.salesTarget);
    const a = Number(row.salesActual);
    globalTarget += t;
    globalActual += a;

    const regionName = row.region?.trim();
    if (!regionName) continue;
    const prev = regionMap.get(regionName) ?? {
      name: regionName,
      salesTarget: 0,
      salesActual: 0,
      achievementPct: null,
    };
    prev.salesTarget += t;
    prev.salesActual += a;
    prev.achievementPct =
      prev.salesTarget > 0 ? prev.salesActual / prev.salesTarget : null;
    regionMap.set(regionName, prev);
  }

  const globalSummary: RegionSummary | null =
    rows.length > 0
      ? {
          name: "Global (All Regions)",
          salesTarget: globalTarget,
          salesActual: globalActual,
          achievementPct: globalTarget > 0 ? globalActual / globalTarget : null,
        }
      : null;

  const activeName = hoveredRegion ?? selectedRegion;
  const activeSummary = activeName
    ? regionMap.get(activeName) ?? null
    : globalSummary;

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
            viewBox="0 0 360 400"
            className="w-full max-w-[300px] h-auto select-none"
            role="img"
            aria-label="Kenya regional performance map"
          >
            {/* Outer Kenya national border */}
            <path
              d={KENYA_BORDER_PATH}
              fill="#f8fafc"
              stroke="#94a3b8"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Decorative Lake Victoria gulf */}
            <path
              d="M22,204 L38,200 L64,207 L56,222 L38,240 L20,232 Z"
              fill="#dbeafe"
              stroke="#93c5fd"
              strokeWidth="1"
              className="pointer-events-none"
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
                    fillOpacity={isSelected || isHovered ? 0.96 : 0.82}
                    stroke={isSelected ? "#0f172a" : "#ffffff"}
                    strokeWidth={isSelected ? 2.8 : 1.8}
                    strokeLinejoin="round"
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
                    y={shape.labelY + 11}
                    textAnchor="middle"
                    className="fill-slate-950 font-bold text-[13px] pointer-events-none"
                  >
                    {pct !== null ? `${(pct * 100).toFixed(1)}%` : "—"}
                  </text>
                </g>
              );
            })}
            {/* Decorative Lake Turkana */}
            <path
              d="M103,44 L111,48 L113,84 L106,106 L100,101 L103,72 Z"
              fill="#dbeafe"
              fillOpacity="0.85"
              stroke="#60a5fa"
              strokeWidth="1"
              className="pointer-events-none"
            />
          </svg>
        </div>

        <div className="md:col-span-2 space-y-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-slate-900">
                {activeName ?? "Global (All Regions)"}
              </div>
              {!activeName && (
                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-slate-200 text-slate-700">
                  National
                </span>
              )}
            </div>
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
                <div className="flex justify-between items-baseline pt-1 border-t border-slate-200">
                  <dt className="font-medium text-slate-700">Achievement:</dt>
                  <dd className={`text-base font-extrabold ${getTextColorClass(activeSummary.achievementPct)}`}>
                    {activeSummary.achievementPct !== null
                      ? `${(activeSummary.achievementPct * 100).toFixed(1)}%`
                      : "—"}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="mt-1 text-slate-500">No targets in period</div>
            )}
            {!activeName && (
              <div className="mt-2 text-[11px] text-slate-500">
                Hover or click a region on the map to filter.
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
