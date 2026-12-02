import type {
  CollectionActionTier,
  DistributorActivityStatus,
} from "../types/sfa";

const TIER_STYLES: Record<
  CollectionActionTier,
  { label: string; className: string }
> = {
  maintain: {
    label: "Maintain (85%+)",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  monitor: {
    label: "Monitor (70–84%)",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  urgent_tighten_credit: {
    label: "Tighten Credit (50–69%)",
    className: "bg-orange-100 text-orange-800 border-orange-200",
  },
  immediate_cod_only: {
    label: "COD Only (<50%)",
    className: "bg-red-100 text-red-800 border-red-200",
  },
  no_target: {
    label: "No Target",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export function ActionTierBadge({ tier }: { tier: CollectionActionTier }) {
  const style = TIER_STYLES[tier];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${style.className}`}
    >
      {style.label}
    </span>
  );
}

const ACTIVITY_STYLES: Record<
  DistributorActivityStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  at_risk: {
    label: "At Risk",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  churned: {
    label: "Churned",
    className: "bg-red-100 text-red-800 border-red-200",
  },
};

export function ActivityStatusBadge({
  status,
}: {
  status: DistributorActivityStatus;
}) {
  const style = ACTIVITY_STYLES[status];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${style.className}`}
    >
      {style.label}
    </span>
  );
}
