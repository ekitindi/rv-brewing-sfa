import {
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { VolumeTrendPoint } from "../types/sfa";

interface VolumeTrendsCardProps {
  scopeLabel: string;
  points: VolumeTrendPoint[];
  loading?: boolean;
}

export default function VolumeTrendsCard({
  scopeLabel,
  points,
  loading = false,
}: VolumeTrendsCardProps) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Month-on-Month Volume Trends (Cases)
          </h2>
          <p className="text-xs text-slate-500">
            Total monthly sales volume across available months
          </p>
        </div>
        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-50 text-blue-800 border border-blue-200">
          {scopeLabel}
        </span>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-500">
          Loading volume trends...
        </div>
      ) : points.length > 0 ? (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 24, right: 20, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v: number) => v.toLocaleString()}
              />
              <Tooltip
                formatter={(value: number, name: string) => [
                  `${Number(value).toLocaleString()} cases`,
                  name,
                ]}
                labelFormatter={(label, payload) => {
                  const pt = payload?.[0]?.payload as VolumeTrendPoint | undefined;
                  if (!pt || pt.momPct === null) return String(label);
                  const sign = pt.momPct >= 0 ? "+" : "";
                  return `${label} (MoM: ${sign}${(pt.momPct * 100).toFixed(1)}%)`;
                }}
              />
              <Line
                type="monotone"
                dataKey="actual"
                name="Volume (Cases)"
                stroke="#1d4ed8"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#1e3a8a", stroke: "#1d4ed8", strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
              >
                <LabelList
                  dataKey="actual"
                  position="top"
                  offset={8}
                  formatter={(val: unknown) =>
                    typeof val === "number" ? val.toLocaleString() : String(val ?? "")
                  }
                  style={{ fontSize: 10, fill: "#1e293b", fontWeight: 600 }}
                />
              </Line>
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-48 flex items-center justify-center text-sm text-slate-500">
          No monthly volume history available for this selection.
        </div>
      )}
    </div>
  );
}
