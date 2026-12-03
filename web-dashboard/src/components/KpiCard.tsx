interface KpiCardProps {
  label: string;
  value: string;
  highlight?: {
    label: string;
    value: string;
  };
  subtitle?: string;
  accent?: "default" | "emerald" | "amber" | "red";
}

const ACCENT_BORDER: Record<NonNullable<KpiCardProps["accent"]>, string> = {
  default: "border-l-slate-400",
  emerald: "border-l-emerald-500",
  amber: "border-l-amber-500",
  red: "border-l-red-500",
};

const HIGHLIGHT_COLOR: Record<NonNullable<KpiCardProps["accent"]>, string> = {
  default: "text-slate-700",
  emerald: "text-emerald-700",
  amber: "text-amber-700",
  red: "text-red-600",
};

export default function KpiCard({
  label,
  value,
  highlight,
  subtitle,
  accent = "default",
}: KpiCardProps) {
  return (
    <div
      className={`bg-white rounded-lg border border-slate-200 border-l-4 ${ACCENT_BORDER[accent]} p-4 shadow-sm flex flex-col justify-between`}
    >
      <div>
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {label}
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2 flex-wrap">
          <div className="text-2xl font-bold text-slate-900">{value}</div>
          {highlight && (
            <div className="flex items-baseline gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {highlight.label}:
              </span>
              <span className={`text-xl font-extrabold ${HIGHLIGHT_COLOR[accent]}`}>
                {highlight.value}
              </span>
            </div>
          )}
        </div>
      </div>
      {subtitle && (
        <div className="mt-1.5 text-xs text-slate-500">{subtitle}</div>
      )}
    </div>
  );
}
