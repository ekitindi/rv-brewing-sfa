import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import type {
  RegionRecord,
  SkuRecord,
  TargetRecord,
  UserProfile,
  UserRole,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

type AdminTab = "users" | "targets" | "skus";

export default function AdminPage({ year, month }: PeriodProps) {
  const [tab, setTab] = useState<AdminTab>("users");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [regions, setRegions] = useState<RegionRecord[]>([]);
  const [targets, setTargets] = useState<TargetRecord[]>([]);
  const [skus, setSkus] = useState<SkuRecord[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New User form
  const [uName, setUName] = useState("");
  const [uPhone, setUPhone] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("changeme123");
  const [uRole, setURole] = useState<UserRole>("rep");
  const [uRegionId, setURegionId] = useState("");

  // Upsert Target form
  const [tRepId, setTRepId] = useState("");
  const [tRegionId, setTRegionId] = useState("");
  const [tSalesTarget, setTSalesTarget] = useState("300000");
  const [tColTarget, setTColTarget] = useState("250000");

  // New SKU form
  const [sName, setSName] = useState("");
  const [sCode, setSCode] = useState("");
  const [sCategory, setSCategory] = useState("");
  const [sPrice, setSPrice] = useState("1000");

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [uRes, rRes, tRes, sRes] = await Promise.all([
        apiFetch<UserProfile[]>("/users"),
        apiFetch<RegionRecord[]>("/regions"),
        apiFetch<TargetRecord[]>(`/targets?year=${year}&month=${month}`),
        apiFetch<SkuRecord[]>("/skus?includeInactive=true"),
      ]);
      setUsers(uRes);
      setRegions(rRes);
      setTargets(tRes);
      setSkus(sRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data");
    }
  }, [year, month]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({
          name: uName,
          phone: uPhone,
          email: uEmail.trim() ? uEmail.trim() : null,
          password: uPassword,
          role: uRole,
          regionId: uRegionId || null,
        }),
      });
      setUName("");
      setUPhone("");
      setUEmail("");
      setMessage("User created successfully.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    }
  }

  async function toggleUserActive(u: UserProfile) {
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !u.active }),
      });
      setMessage(`Updated ${u.name} status.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    }
  }

  async function handleUpsertTarget(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiFetch("/targets", {
        method: "POST",
        body: JSON.stringify({
          repId: tRepId || null,
          regionId: tRegionId || null,
          year,
          month,
          salesTarget: Number(tSalesTarget),
          collectionTarget: tColTarget ? Number(tColTarget) : null,
        }),
      });
      setMessage(`Target saved for ${year}-${String(month).padStart(2, "0")}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save target");
    }
  }

  async function handleCreateSku(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiFetch("/skus", {
        method: "POST",
        body: JSON.stringify({
          name: sName,
          code: sCode.trim() ? sCode.trim() : null,
          category: sCategory.trim() ? sCategory.trim() : null,
          unitPrice: Number(sPrice),
        }),
      });
      setSName("");
      setSCode("");
      setSCategory("");
      setMessage("SKU created successfully.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create SKU");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Setup</h1>
        <p className="text-sm text-slate-500">
          Manage users, monthly targets, and product SKUs
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {(["users", "targets", "skus"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 capitalize ${
              tab === t
                ? "border-amber-600 text-amber-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {message && (
        <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-3">
          {message}
        </div>
      )}
      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-3">
          {error}
        </div>
      )}

      {tab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">Add User</h2>
            <input
              type="text"
              placeholder="Full name"
              value={uName}
              onChange={(e) => setUName(e.target.value)}
              required
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              placeholder="Phone (e.g. 0712345678)"
              value={uPhone}
              onChange={(e) => setUPhone(e.target.value)}
              required
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={uEmail}
              onChange={(e) => setUEmail(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="password"
              placeholder="Initial password (min 8 chars)"
              value={uPassword}
              onChange={(e) => setUPassword(e.target.value)}
              required
              minLength={8}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <select
              value={uRole}
              onChange={(e) => setURole(e.target.value as UserRole)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
            >
              <option value="rep">Rep</option>
              <option value="regional_manager">Regional Manager</option>
              <option value="national_manager">National Manager</option>
              <option value="csuite">C-Suite</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={uRegionId}
              onChange={(e) => setURegionId(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
            >
              <option value="">No region (National / Admin)</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium py-2 rounded"
            >
              Create User
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Users ({users.length})
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2">Name</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100">
                    <td className="py-2 font-medium text-slate-900">{u.name}</td>
                    <td>{u.phone}</td>
                    <td className="capitalize">{u.role.replace("_", " ")}</td>
                    <td>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          u.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => void toggleUserActive(u)}
                        className="text-xs font-medium text-amber-700 hover:underline"
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "targets" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleUpsertTarget}
            className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Set Target ({year}-{String(month).padStart(2, "0")})
            </h2>
            <select
              value={tRepId}
              onChange={(e) => setTRepId(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
            >
              <option value="">Select Rep (optional)</option>
              {users
                .filter((u) => u.role === "rep")
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
            </select>
            <select
              value={tRegionId}
              onChange={(e) => setTRegionId(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
            >
              <option value="">Select Region (optional)</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              placeholder="Sales target (KES)"
              value={tSalesTarget}
              onChange={(e) => setTSalesTarget(e.target.value)}
              required
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              min="0"
              placeholder="Collection target (KES)"
              value={tColTarget}
              onChange={(e) => setTColTarget(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium py-2 rounded"
            >
              Save Target
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Targets for {year}-{String(month).padStart(2, "0")} ({targets.length})
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2">Rep</th>
                  <th>Region</th>
                  <th className="text-right">Sales Target</th>
                  <th className="text-right">Sales Actual</th>
                  <th className="text-right">Collection Target</th>
                </tr>
              </thead>
              <tbody>
                {targets.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 font-medium text-slate-900">
                      {t.rep?.name ?? "—"}
                    </td>
                    <td>{t.region?.name ?? "—"}</td>
                    <td className="text-right">{t.salesTarget.toLocaleString()}</td>
                    <td className="text-right">{t.salesActual.toLocaleString()}</td>
                    <td className="text-right">
                      {t.collectionTarget !== null
                        ? t.collectionTarget.toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "skus" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateSku}
            className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">Add SKU</h2>
            <input
              type="text"
              placeholder="SKU Name (e.g. SUPA #2)"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              required
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              placeholder="Code (e.g. SUPA-02)"
              value={sCode}
              onChange={(e) => setSCode(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              placeholder="Category (e.g. Beer / Spirits)"
              value={sCategory}
              onChange={(e) => setSCategory(e.target.value)}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Unit Price (KES)"
              value={sPrice}
              onChange={(e) => setSPrice(e.target.value)}
              required
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium py-2 rounded"
            >
              Create SKU
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-lg border border-slate-200 p-4 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Product SKUs ({skus.length})
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2">Name</th>
                  <th>Code</th>
                  <th>Category</th>
                  <th>UoM</th>
                  <th className="text-right">Unit Price (KES)</th>
                </tr>
              </thead>
              <tbody>
                {skus.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2 font-medium text-slate-900">{s.name}</td>
                    <td className="text-slate-600">{s.code ?? "—"}</td>
                    <td className="text-slate-600">{s.category ?? "—"}</td>
                    <td className="text-slate-600">{s.uom}</td>
                    <td className="text-right font-medium">
                      {s.unitPrice.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
