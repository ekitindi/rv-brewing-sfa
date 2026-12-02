interface KpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  accent?: "default" | "emerald" | "amber" | "red";
}

const ACCENT_BORDER: Record<NonNullable<KpiCardProps["accent"]>, string> = {
  default: "border-l-slate-400",
  emerald: "border-l-emerald-500",
  amber: "border-l-amber-500",
  red: "border-l-red-500",
};

export default function KpiCard({
  label,
  value,
  subtitle,
  accent = "default",
}: KpiCardProps) {
  return (
    <div
      className={`bg-white rounded-lg border border-slate-200 border-l-4 ${ACCENT_BORDER[accent]} p-4 shadow-sm`}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {subtitle && (
        <div className="mt-1 text-xs text-slate-500">{subtitle}</div>
      )}
    </div>
  );
}
