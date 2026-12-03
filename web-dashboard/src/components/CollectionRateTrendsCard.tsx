import {
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CollectionTrendPoint } from "../types/sfa";

interface CollectionRateTrendsCardProps {
  scopeLabel: string;
  points: CollectionTrendPoint[];
  loading?: boolean;
}

export default function CollectionRateTrendsCard({
  scopeLabel,
  points,
  loading = false,
}: CollectionRateTrendsCardProps) {
  const hasCollectionTrend = points.some((p) => p.collectionRatePct !== null);

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Month-on-Month Collection Rate Achievement Trend (%)
          </h2>
          <p className="text-xs text-slate-500">
            Monthly collections received as % of sales billed (target benchmark: 85%)
          </p>
        </div>
        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          {scopeLabel}
        </span>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-500">
          Loading collection rate trends...
        </div>
      ) : hasCollectionTrend ? (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={points}
              margin={{ top: 24, right: 20, left: 4, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                domain={[0, (max: number) => Math.max(100, Math.ceil((max + 10) / 10) * 10)]}
                tickFormatter={(v: number) => `${v}%`}
              />
              <ReferenceLine
                y={85}
                stroke="#059669"
                strokeDasharray="4 4"
                label={{
                  value: "85% Target",
                  position: "insideTopRight",
                  fill: "#059669",
                  fontSize: 10,
                }}
              />
              <Tooltip
                formatter={(value: number) => [`${Number(value).toFixed(1)}%`, "Collection Rate"]}
                labelFormatter={(label, payload) => {
                  const pt = payload?.[0]?.payload as CollectionTrendPoint | undefined;
                  if (!pt) return String(label);
                  return `${label} — Billed: KES ${pt.salesBilledKes.toLocaleString()} | Collected: KES ${pt.collectionsKes.toLocaleString()}`;
                }}
              />
              <Line
                type="monotone"
                dataKey="collectionRatePct"
                name="Collection Rate %"
                stroke="#0f766e"
                strokeWidth={2.5}
                connectNulls
                dot={{ r: 4, fill: "#0f766e", stroke: "#115e59", strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
              >
                <LabelList
                  dataKey="collectionRatePct"
                  position="top"
                  offset={8}
                  formatter={(val: unknown) =>
                    typeof val === "number" ? `${val.toFixed(0)}%` : ""
                  }
                  style={{ fontSize: 10, fill: "#0f172a", fontWeight: 600 }}
                />
              </Line>
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-48 flex items-center justify-center text-sm text-slate-500">
          No monthly billing &amp; collection history available for this selection.
        </div>
      )}
    </div>
  );
}
