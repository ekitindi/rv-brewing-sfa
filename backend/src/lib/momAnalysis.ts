export const MOM_ANOMALY_THRESHOLD = 0.35;
export const MOM_SIGNIFICANT_THRESHOLD = 0.6;
export const MOM_ANOMALY_MIN_PRIOR = 500;

export type MomSeverity = "significant" | "notable" | "normal";

export interface MomRepDelta {
  repId: string;
  repName: string;
  priorActual: number;
  currActual: number;
}

export interface MomAnomalyRep {
  repId: string;
  repName: string;
  regionName: string | null;
  priorActual: number;
  currActual: number;
  momPct: number;
  severity: "significant" | "notable";
  reason: string;
}

export interface MomDriverInput {
  priorActual: number;
  currActual: number;
  priorDealers?: Map<string, number>;
  currDealers?: Map<string, number>;
  priorSkus?: Map<string, number>;
  currSkus?: Map<string, number>;
  repDeltas?: MomRepDelta[];
  includeRepNames?: boolean;
}

export interface MomDriverResult {
  isAnomaly: boolean;
  severity: MomSeverity;
  reason: string | null;
}

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function findRepClause(
  repDeltas: MomRepDelta[] | undefined,
  overallDelta: number
): string | null {
  if (!repDeltas || repDeltas.length === 0) return null;

  const withDelta = repDeltas
    .map((r) => ({
      ...r,
      delta: r.currActual - r.priorActual,
    }))
    .filter((r) => Math.abs(r.delta) > 0);

  if (withDelta.length === 0) return null;

  const directional =
    overallDelta !== 0
      ? withDelta.filter((r) => (overallDelta > 0 ? r.delta > 0 : r.delta < 0))
      : withDelta;

  const pool = directional.length > 0 ? directional : withDelta;
  pool.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const top = pool[0];
  const sign = top.delta >= 0 ? "+" : "-";
  const pctStr =
    top.priorActual > 0
      ? `${top.delta >= 0 ? "+" : ""}${((top.delta / top.priorActual) * 100).toFixed(1)}%, `
      : "";
  return `Led by ${top.repName} (${pctStr}${sign}${fmtInt(Math.abs(top.delta))} cases)`;
}

function findDistributorClause(
  priorDealers: Map<string, number> | undefined,
  currDealers: Map<string, number> | undefined,
  priorTotal: number,
  currTotal: number,
  overallDelta: number
): string | null {
  if (!priorDealers && !currDealers) return null;
  const pMap = priorDealers ?? new Map<string, number>();
  const cMap = currDealers ?? new Map<string, number>();
  const names = new Set<string>([...pMap.keys(), ...cMap.keys()]);
  if (names.size === 0) return null;

  const lost: Array<{ name: string; vol: number }> = [];
  const gained: Array<{ name: string; vol: number }> = [];
  const changed: Array<{ name: string; prior: number; curr: number; delta: number }> = [];

  for (const name of names) {
    const p = pMap.get(name) ?? 0;
    const c = cMap.get(name) ?? 0;
    if (p > 0 && c === 0) {
      lost.push({ name, vol: p });
    } else if (p === 0 && c > 0) {
      gained.push({ name, vol: c });
    }
    if (p > 0 || c > 0) {
      changed.push({ name, prior: p, curr: c, delta: c - p });
    }
  }

  if (overallDelta < 0) {
    if (lost.length > 0) {
      lost.sort((a, b) => b.vol - a.vol);
      const top = lost[0];
      const share = priorTotal > 0 ? Math.round((top.vol / priorTotal) * 100) : 0;
      return `Lost ${top.name} (-${fmtInt(top.vol)} cases${share > 0 ? `, ${share}% of prior` : ""})`;
    }
    const drops = changed.filter((d) => d.delta < 0).sort((a, b) => a.delta - b.delta);
    if (drops.length > 0) {
      const top = drops[0];
      const pct = top.prior > 0 ? Math.round((Math.abs(top.delta) / top.prior) * 100) : 0;
      return `${top.name} down ${pct}% (-${fmtInt(Math.abs(top.delta))} cases)`;
    }
  } else if (overallDelta > 0) {
    if (gained.length > 0) {
      gained.sort((a, b) => b.vol - a.vol);
      const top = gained[0];
      const share = currTotal > 0 ? Math.round((top.vol / currTotal) * 100) : 0;
      return `Gained ${top.name} (+${fmtInt(top.vol)} cases${share > 0 ? `, ${share}% of curr` : ""})`;
    }
    const gains = changed.filter((d) => d.delta > 0).sort((a, b) => b.delta - a.delta);
    if (gains.length > 0) {
      const top = gains[0];
      const pct = top.prior > 0 ? Math.round((top.delta / top.prior) * 100) : 100;
      return `${top.name} up ${pct}% (+${fmtInt(top.delta)} cases)`;
    }
  } else {
    changed.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const top = changed[0];
    if (top && Math.abs(top.delta) >= 25) {
      const verb = top.delta >= 0 ? "up" : "down";
      const sign = top.delta >= 0 ? "+" : "-";
      return `${top.name} ${verb} (${sign}${fmtInt(Math.abs(top.delta))} cases)`;
    }
  }

  return null;
}

function findSkuClause(
  priorSkus: Map<string, number> | undefined,
  currSkus: Map<string, number> | undefined,
  overallDelta: number
): string | null {
  if (!priorSkus && !currSkus) return null;
  const pMap = priorSkus ?? new Map<string, number>();
  const cMap = currSkus ?? new Map<string, number>();
  const names = new Set<string>([...pMap.keys(), ...cMap.keys()]);
  if (names.size === 0) return null;

  const deltas: Array<{ name: string; prior: number; curr: number; delta: number; pct: number }> = [];
  for (const name of names) {
    const p = pMap.get(name) ?? 0;
    const c = cMap.get(name) ?? 0;
    if (p <= 0 && c <= 0) continue;
    const delta = c - p;
    const pct = p > 0 ? (delta / p) * 100 : c > 0 ? 100 : 0;
    deltas.push({ name, prior: p, curr: c, delta, pct });
  }
  if (deltas.length === 0) return null;

  const directional =
    overallDelta !== 0
      ? deltas.filter((d) => (overallDelta > 0 ? d.delta > 0 : d.delta < 0))
      : deltas;
  const pool = directional.length > 0 ? directional : deltas;
  pool.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const top = pool[0];
  if (Math.abs(top.delta) < 50 && Math.abs(top.pct) < 25) {
    return null;
  }

  if (top.delta < 0) {
    return `${top.name} down ${Math.round(Math.abs(top.pct))}% (-${fmtInt(Math.abs(top.delta))} cases)`;
  }
  if (top.delta > 0) {
    return `${top.name} up ${Math.round(top.pct)}% (+${fmtInt(top.delta)} cases)`;
  }
  return null;
}

/**
 * Computes MoM anomaly status (> ±35% with > 500 prior cases, matching Sheet 11)
 * and builds a concise data-backed explanation from rep, distributor, and SKU deltas.
 */
export function analyzeMomDrivers(input: MomDriverInput): MomDriverResult {
  const { priorActual, currActual } = input;
  if (priorActual <= 0) {
    if (currActual > 0) {
      return {
        isAnomaly: false,
        severity: "normal",
        reason: `New volume recorded (+${fmtInt(currActual)} cases; no prior month baseline)`,
      };
    }
    return { isAnomaly: false, severity: "normal", reason: null };
  }

  const delta = currActual - priorActual;
  const momPct = delta / priorActual;
  const isAnomaly =
    Math.abs(momPct) > MOM_ANOMALY_THRESHOLD && priorActual > MOM_ANOMALY_MIN_PRIOR;
  const severity: MomSeverity = isAnomaly
    ? Math.abs(momPct) > MOM_SIGNIFICANT_THRESHOLD
      ? "significant"
      : "notable"
    : "normal";

  const clauses: string[] = [];
  if (input.includeRepNames) {
    const repClause = findRepClause(input.repDeltas, delta);
    if (repClause) clauses.push(repClause);
  }

  const distClause = findDistributorClause(
    input.priorDealers,
    input.currDealers,
    priorActual,
    currActual,
    delta
  );
  if (distClause) clauses.push(distClause);

  if (clauses.length < 2) {
    const skuClause = findSkuClause(input.priorSkus, input.currSkus, delta);
    if (skuClause) clauses.push(skuClause);
  }

  const prefix =
    severity === "significant"
      ? "⚠ Significant (>60%): "
      : severity === "notable"
      ? "• Notable (>35%): "
      : "";

  if (clauses.length === 0) {
    if (delta === 0) {
      return { isAnomaly, severity, reason: "Flat volume vs prior month" };
    }
    const dir = delta > 0 ? "up" : "down";
    const sign = delta > 0 ? "+" : "-";
    return {
      isAnomaly,
      severity,
      reason: `${prefix}Volume ${dir} ${sign}${fmtInt(Math.abs(delta))} cases vs prior month`,
    };
  }

  return {
    isAnomaly,
    severity,
    reason: `${prefix}${clauses.slice(0, 2).join(" • ")}`,
  };
}

export function buildAnomalyReps(params: {
  repMap: Map<string, { repName: string; regionName: string | null; priorActual: number; currActual: number }>;
  priorDealersByRep: Map<string, Map<string, number>>;
  currDealersByRep: Map<string, Map<string, number>>;
  priorSkusByRep: Map<string, Map<string, number>>;
  currSkusByRep: Map<string, Map<string, number>>;
}): MomAnomalyRep[] {
  const anomalies: MomAnomalyRep[] = [];

  for (const [repId, info] of params.repMap.entries()) {
    if (info.priorActual <= MOM_ANOMALY_MIN_PRIOR) continue;
    const momPct = (info.currActual - info.priorActual) / info.priorActual;
    if (Math.abs(momPct) <= MOM_ANOMALY_THRESHOLD) continue;

    const analysis = analyzeMomDrivers({
      priorActual: info.priorActual,
      currActual: info.currActual,
      priorDealers: params.priorDealersByRep.get(repId),
      currDealers: params.currDealersByRep.get(repId),
      priorSkus: params.priorSkusByRep.get(repId),
      currSkus: params.currSkusByRep.get(repId),
      includeRepNames: false,
    });

    anomalies.push({
      repId,
      repName: info.repName,
      regionName: info.regionName,
      priorActual: info.priorActual,
      currActual: info.currActual,
      momPct,
      severity: analysis.severity === "significant" ? "significant" : "notable",
      reason:
        analysis.reason ??
        `${momPct >= 0 ? "Up" : "Down"} ${Math.abs(momPct * 100).toFixed(1)}% vs prior month`,
    });
  }

  anomalies.sort((a, b) => Math.abs(b.momPct) - Math.abs(a.momPct));
  return anomalies;
}
