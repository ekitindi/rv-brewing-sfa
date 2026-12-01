import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

// Manager dashboard skeleton: pulls live achievement data from /reports/achievement
// and renders it as a table for now. The Kenya SVG map component (ported from the
// earlier standalone dashboard project) plugs in here as <KenyaMap regions={...} />
// once that component is migrated in — see docs/PROJECT_PLAN.md Phase 2 item 6.

interface AchievementRow {
  repName: string;
  region: string;
  territory: string;
  salesTarget: number | string;
  salesActual: number | string;
  achievementPct: number | null;
}

export default function ManagerDashboard() {
  const [rows, setRows] = useState<AchievementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/reports/achievement")
      .then((data) => setRows(data.rows))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6">Loading...</div>;
  if (error) return <div className="p-6 text-red-600">Error: {error}</div>;

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold mb-4">Regional Performance</h1>
      {/* TODO: <KenyaMap regions={rows} /> goes here, colour-coded by achievementPct */}
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left border-b">
            <th className="py-2">Rep</th>
            <th>Region</th>
            <th>Territory</th>
            <th>Target</th>
            <th>Actual</th>
            <th>Achievement</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b">
              <td className="py-2">{r.repName}</td>
              <td>{r.region}</td>
              <td>{r.territory}</td>
              <td>{Number(r.salesTarget).toLocaleString()}</td>
              <td>{Number(r.salesActual).toLocaleString()}</td>
              <td>{r.achievementPct != null ? `${(r.achievementPct * 100).toFixed(0)}%` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
