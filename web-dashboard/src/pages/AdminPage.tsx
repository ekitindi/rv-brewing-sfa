import { FormEvent, useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useSync } from "../context/SyncContext";
import { apiFetch } from "../lib/api";
import type {
  RegionRecord,
  SkuRecord,
  SyncStatusResponse,
  TargetRecord,
  UserProfile,
  UserRole,
} from "../types/sfa";

interface PeriodProps {
  year: number;
  month: number;
}

type ManageTab = "users" | "regions" | "targets" | "skus" | "sync";

export default function AdminPage({ year, month }: PeriodProps) {
  const { user: currentUser } = useAuth();
  const { status: liveSync, dataVersion } = useSync();
  const isAdmin = currentUser?.role === "admin";

  const [tab, setTab] = useState<ManageTab>("users");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [regions, setRegions] = useState<RegionRecord[]>([]);
  const [targets, setTargets] = useState<TargetRecord[]>([]);
  const [skus, setSkus] = useState<SkuRecord[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create / Edit User state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [uName, setUName] = useState("");
  const [uPhone, setUPhone] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("changeme123");
  const [uRole, setURole] = useState<UserRole>("rep");
  const [uRegionId, setURegionId] = useState("");
  const [uTerritoryId, setUTerritoryId] = useState("");

  // Region & Territory management state
  const [newRegionName, setNewRegionName] = useState("");
  const [editRegionId, setEditRegionId] = useState("");
  const [editRegionName, setEditRegionName] = useState("");
  const [territoryRegionId, setTerritoryRegionId] = useState("");
  const [newTerritoryName, setNewTerritoryName] = useState("");
  const [editingTerritoryId, setEditingTerritoryId] = useState<string | null>(null);
  const [editTerritoryName, setEditTerritoryName] = useState("");
  const [editTerritoryRegionId, setEditTerritoryRegionId] = useState("");
  const [assignManagerByRegion, setAssignManagerByRegion] = useState<Record<string, string>>({});
  const [assignRepByRegion, setAssignRepByRegion] = useState<Record<string, string>>({});
  const [assignRepTerrByRegion, setAssignRepTerrByRegion] = useState<Record<string, string>>({});
  const [transferRepId, setTransferRepId] = useState<string | null>(null);
  const [transferRegionId, setTransferRegionId] = useState("");
  const [transferTerritoryId, setTransferTerritoryId] = useState("");

  // Upsert Target form
  const [tRepId, setTRepId] = useState("");
  const [tRegionId, setTRegionId] = useState("");
  const [tSalesTarget, setTSalesTarget] = useState("5000");
  const [tColTarget, setTColTarget] = useState("500000");

  // New SKU form
  const [sName, setSName] = useState("");
  const [sCode, setSCode] = useState("");
  const [sCategory, setSCategory] = useState("");
  const [sPrice, setSPrice] = useState("0");

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [uRes, rRes, tRes, sRes, syncRes] = await Promise.all([
        apiFetch<UserProfile[]>("/users"),
        apiFetch<RegionRecord[]>("/regions"),
        apiFetch<TargetRecord[]>(`/targets?year=${year}&month=${month}`),
        apiFetch<SkuRecord[]>("/skus?includeInactive=true"),
        apiFetch<SyncStatusResponse>("/import/sync-status"),
      ]);
      setUsers(uRes);
      setRegions(rRes);
      setTargets(tRes);
      setSkus(sRes);
      setSyncStatus(syncRes);
      if (rRes.length > 0 && !territoryRegionId) {
        setTerritoryRegionId(rRes[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load management data");
    }
  }, [year, month, territoryRegionId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, dataVersion]);

  const selectedRegionObj = regions.find((r) => r.id === uRegionId);
  const territoryOptions = selectedRegionObj?.territories ?? [];

  function startEditUser(u: UserProfile) {
    setEditingUserId(u.id);
    setUName(u.name);
    setUPhone(u.phone);
    setUEmail(u.email ?? "");
    setUPassword("");
    setURole(u.role);
    setURegionId(u.regionId ?? "");
    setUTerritoryId(u.territoryId ?? "");
    setMessage(null);
    setError(null);
  }

  function resetUserForm() {
    setEditingUserId(null);
    setUName("");
    setUPhone("");
    setUEmail("");
    setUPassword("changeme123");
    setURole("rep");
    setURegionId("");
    setUTerritoryId("");
  }

  async function handleSaveUser(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      if (editingUserId) {
        await apiFetch(`/users/${editingUserId}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: uName,
            phone: uPhone,
            email: uEmail.trim() ? uEmail.trim() : null,
            ...(uPassword.trim().length >= 8 ? { password: uPassword } : {}),
            role: uRole,
            regionId: uRegionId || null,
            territoryId: uTerritoryId || null,
          }),
        });
        setMessage(`Updated ${uName}.`);
      } else {
        await apiFetch("/users", {
          method: "POST",
          body: JSON.stringify({
            name: uName,
            phone: uPhone,
            email: uEmail.trim() ? uEmail.trim() : null,
            password: uPassword,
            role: uRole,
            regionId: uRegionId || null,
            territoryId: uTerritoryId || null,
          }),
        });
        setMessage("User created successfully.");
      }
      resetUserForm();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save user");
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

  async function handleCreateRegion(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiFetch("/regions", {
        method: "POST",
        body: JSON.stringify({ name: newRegionName }),
      });
      setNewRegionName("");
      setMessage("Region created.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create region");
    }
  }

  async function handleRenameRegion(e: FormEvent) {
    e.preventDefault();
    if (!editRegionId) return;
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/regions/${editRegionId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editRegionName }),
      });
      setEditRegionId("");
      setEditRegionName("");
      setMessage("Region updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update region");
    }
  }

  async function handleCreateTerritory(e: FormEvent) {
    e.preventDefault();
    if (!territoryRegionId) return;
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/regions/${territoryRegionId}/territories`, {
        method: "POST",
        body: JSON.stringify({ name: newTerritoryName }),
      });
      setNewTerritoryName("");
      setMessage("Territory added.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create territory");
    }
  }

  async function handleSaveTerritory(e: FormEvent) {
    e.preventDefault();
    if (!editingTerritoryId) return;
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/regions/territories/${editingTerritoryId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editTerritoryName,
          regionId: editTerritoryRegionId,
        }),
      });
      setEditingTerritoryId(null);
      setMessage("Territory updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update territory");
    }
  }

  async function handleDeleteTerritory(territoryId: string, name: string) {
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/regions/territories/${territoryId}`, {
        method: "DELETE",
      });
      setMessage(`Removed territory "${name}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove territory");
    }
  }

  async function handleDeleteRegion(regionId: string, name: string) {
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/regions/${regionId}`, {
        method: "DELETE",
      });
      setMessage(`Removed region "${name}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove region");
    }
  }

  async function handleAssignManagerToRegion(regionId: string, userId: string | null) {
    if (!userId) return;
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ regionId, territoryId: null }),
      });
      setMessage(regionId ? "Regional manager assigned." : "Regional manager unassigned.");
      setAssignManagerByRegion((prev) => ({ ...prev, [regionId]: "" }));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign regional manager");
    }
  }

  async function handleUnassignManager(userId: string) {
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ regionId: null, territoryId: null }),
      });
      setMessage("Regional manager unassigned from region.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unassign regional manager");
    }
  }

  async function handleTransferUser(
    userId: string,
    regionId: string | null,
    territoryId: string | null
  ) {
    setMessage(null);
    setError(null);
    try {
      await apiFetch(`/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({
          regionId: regionId || null,
          territoryId: territoryId || null,
        }),
      });
      setTransferRepId(null);
      setMessage("Sales rep assignment updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to transfer sales rep");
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
          uom: "case",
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

  async function handleSyncExcel() {
    setMessage(null);
    setError(null);
    setSyncing(true);
    try {
      const res = await apiFetch<{
        targetsImported: number;
        skuVolumesImported: number;
        dealerPerformancesImported: number;
        collectionsImported: number;
        weeklySalesImported: number;
      }>("/import/sync-master-excel", { method: "POST" });
      setMessage(
        `Synced master_sales_data.xlsx: ${res.targetsImported} targets, ${res.skuVolumesImported} SKU rows, ${res.dealerPerformancesImported} dealer rows, ${res.collectionsImported} collections, ${res.weeklySalesImported} weekly rows.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Master Excel sync failed");
    } finally {
      setSyncing(false);
    }
  }

  const availableRoles: Array<{ value: UserRole; label: string }> = isAdmin
    ? [
        { value: "rep", label: "Sales Rep" },
        { value: "regional_manager", label: "Regional Manager" },
        { value: "national_manager", label: "National Sales Manager" },
        { value: "csuite", label: "C-Suite" },
        { value: "admin", label: "Admin" },
      ]
    : [
        { value: "rep", label: "Sales Rep" },
        { value: "regional_manager", label: "Regional Manager" },
      ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Team, Regions &amp; Master Data Management
        </h1>
        <p className="text-sm text-slate-500">
          {isAdmin
            ? "Manage all users, regions, territories, targets, SKUs, and Excel sync"
            : "Create and assign sales reps & regional managers, manage regions/territories, and sync monthly Excel data"}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {(
          [
            { key: "users", label: "Users & Assignments" },
            { key: "regions", label: "Regions & Territories" },
            { key: "targets", label: "Targets" },
            { key: "skus", label: "SKUs" },
            { key: "sync", label: "Master Excel Sync" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 ${
              tab === t.key
                ? "border-amber-600 text-amber-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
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
            onSubmit={handleSaveUser}
            className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingUserId ? "Edit User & Assignment" : "Create User"}
              </h2>
              {editingUserId && (
                <button
                  type="button"
                  onClick={resetUserForm}
                  className="text-xs text-slate-500 underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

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
              placeholder={
                editingUserId
                  ? "New password (leave blank to keep)"
                  : "Initial password (min 8 chars)"
              }
              value={uPassword}
              onChange={(e) => setUPassword(e.target.value)}
              required={!editingUserId}
              minLength={editingUserId && !uPassword ? undefined : 8}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
            />
            <select
              value={uRole}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setURole(nextRole);
                if (nextRole !== "rep") {
                  setUTerritoryId("");
                }
              }}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
            >
              {availableRoles.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <select
              value={uRegionId}
              onChange={(e) => {
                setURegionId(e.target.value);
                setUTerritoryId("");
              }}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
            >
              <option value="">No region assigned</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              value={uTerritoryId}
              onChange={(e) => setUTerritoryId(e.target.value)}
              disabled={!uRegionId || uRole !== "rep"}
              className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white disabled:bg-slate-100"
            >
              <option value="">
                {uRole === "rep" ? "No territory assigned" : "N/A for non-rep roles"}
              </option>
              {territoryOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium py-2 rounded"
            >
              {editingUserId ? "Save Changes" : "Create User"}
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
                  <th>Region / Territory</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const canManageUser =
                    isAdmin || u.role === "rep" || u.role === "regional_manager";
                  return (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="py-2 font-medium text-slate-900">{u.name}</td>
                      <td className="text-xs text-slate-600">{u.phone}</td>
                      <td className="capitalize text-xs">{u.role.replace("_", " ")}</td>
                      <td className="text-xs text-slate-600">
                        {u.region?.name ?? "—"}
                        {u.territory?.name ? ` / ${u.territory.name}` : ""}
                      </td>
                      <td>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            u.active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {u.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-right space-x-2 whitespace-nowrap">
                        {canManageUser ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="text-xs font-medium text-slate-700 hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleUserActive(u)}
                              className="text-xs font-medium text-amber-700 hover:underline"
                            >
                              {u.active ? "Disable" : "Enable"}
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">Protected</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "regions" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={handleCreateRegion}
              className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <h2 className="text-sm font-semibold text-slate-900">Create Region</h2>
              <input
                type="text"
                placeholder="Region name (e.g. Coast)"
                value={newRegionName}
                onChange={(e) => setNewRegionName(e.target.value)}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="w-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium py-2 rounded"
              >
                Create Region
              </button>
            </form>

            <form
              onSubmit={handleRenameRegion}
              className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <h2 className="text-sm font-semibold text-slate-900">Rename Region</h2>
              <select
                value={editRegionId}
                onChange={(e) => {
                  setEditRegionId(e.target.value);
                  const found = regions.find((r) => r.id === e.target.value);
                  setEditRegionName(found?.name ?? "");
                }}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
              >
                <option value="">Select region...</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="New region name"
                value={editRegionName}
                onChange={(e) => setEditRegionName(e.target.value)}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="w-full bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium py-2 rounded"
              >
                Update Region
              </button>
            </form>

            <form
              onSubmit={handleCreateTerritory}
              className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <h2 className="text-sm font-semibold text-slate-900">Add Territory</h2>
              <select
                value={territoryRegionId}
                onChange={(e) => setTerritoryRegionId(e.target.value)}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
              >
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Territory name (e.g. Mombasa)"
                value={newTerritoryName}
                onChange={(e) => setNewTerritoryName(e.target.value)}
                required
                className="w-full border border-slate-300 rounded px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="w-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium py-2 rounded"
              >
                Add Territory
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {regions.map((reg) => {
              const allManagers = users.filter((u) => u.role === "regional_manager");
              const allReps = users.filter((u) => u.role === "rep");
              const managers = allManagers.filter((u) => u.regionId === reg.id);
              const assignableManagers = allManagers.filter((u) => u.regionId !== reg.id);
              const repsInRegion = allReps.filter((u) => u.regionId === reg.id);
              const transferableReps = allReps.filter((u) => u.regionId !== reg.id);
              const selectedMgrId = assignManagerByRegion[reg.id] ?? "";
              const selectedRepId = assignRepByRegion[reg.id] ?? "";
              const selectedRepTerrId = assignRepTerrByRegion[reg.id] ?? "";

              return (
                <div
                  key={reg.id}
                  className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        {reg.name}
                      </h3>
                      <span className="text-xs text-slate-500">
                        {reg.territories.length} territories • {repsInRegion.length} reps
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setEditRegionId(reg.id);
                          setEditRegionName(reg.name);
                        }}
                        className="text-slate-700 hover:underline font-medium"
                      >
                        Rename
                      </button>
                      {reg.territories.length === 0 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteRegion(reg.id, reg.name)}
                          className="text-red-600 hover:underline font-medium"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Regional Manager assignment & transfer */}
                  <div className="bg-slate-50 rounded border border-slate-200 p-2.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Regional Manager(s)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {managers.length > 0 ? (
                        managers.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs rounded bg-white border border-slate-300 text-slate-800"
                          >
                            {m.name}
                            <button
                              type="button"
                              title="Unassign manager from region"
                              onClick={() => void handleUnassignManager(m.id)}
                              className="text-red-600 hover:text-red-800 font-bold"
                            >
                              ×
                            </button>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-500">None assigned</span>
                      )}
                    </div>
                    {assignableManagers.length > 0 && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <select
                          value={selectedMgrId}
                          onChange={(e) =>
                            setAssignManagerByRegion((prev) => ({
                              ...prev,
                              [reg.id]: e.target.value,
                            }))
                          }
                          className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                        >
                          <option value="">Assign / transfer manager...</option>
                          {assignableManagers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.region?.name ?? "Unassigned"})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!selectedMgrId}
                          onClick={() => void handleAssignManagerToRegion(reg.id, selectedMgrId)}
                          className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-40"
                        >
                          Assign Manager
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Territories list with edit / move / remove */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">Territories</div>
                    {reg.territories.length > 0 ? (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                        {reg.territories.map((t) => {
                          const terrReps = repsInRegion.filter((r) => r.territoryId === t.id);
                          const isEditingThis = editingTerritoryId === t.id;
                          return (
                            <div key={t.id} className="p-2 text-xs space-y-2">
                              {isEditingThis ? (
                                <form
                                  onSubmit={handleSaveTerritory}
                                  className="flex flex-wrap items-center gap-2"
                                >
                                  <input
                                    type="text"
                                    value={editTerritoryName}
                                    onChange={(e) => setEditTerritoryName(e.target.value)}
                                    required
                                    className="border border-slate-300 rounded px-2 py-1 text-xs"
                                  />
                                  <select
                                    value={editTerritoryRegionId}
                                    onChange={(e) => setEditTerritoryRegionId(e.target.value)}
                                    className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                                  >
                                    {regions.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.name}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="submit"
                                    className="px-2.5 py-1 rounded bg-amber-600 text-white font-medium"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingTerritoryId(null)}
                                    className="px-2 py-1 text-slate-500 hover:underline"
                                  >
                                    Cancel
                                  </button>
                                </form>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <span className="font-medium text-slate-800">{t.name}</span>
                                    <span className="text-slate-500 ml-2">
                                      ({terrReps.length > 0
                                        ? terrReps.map((r) => r.name).join(", ")
                                        : "No rep assigned"})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingTerritoryId(t.id);
                                        setEditTerritoryName(t.name);
                                        setEditTerritoryRegionId(reg.id);
                                      }}
                                      className="text-slate-700 hover:underline font-medium"
                                    >
                                      Edit / Move
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteTerritory(t.id, t.name)}
                                      className="text-red-600 hover:underline font-medium"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">No territories in this region.</div>
                    )}
                  </div>

                  {/* Sales Reps in Region & quick transfer */}
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-semibold text-slate-700">
                      Sales Reps &amp; Transfers
                    </div>
                    {repsInRegion.length > 0 && (
                      <div className="space-y-1.5">
                        {repsInRegion.map((rep) => {
                          const isTransferring = transferRepId === rep.id;
                          const transferTerrOptions =
                            regions.find((r) => r.id === transferRegionId)?.territories ?? [];
                          return (
                            <div
                              key={rep.id}
                              className="text-xs bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-medium text-slate-900">{rep.name}</span>
                                  <span className="text-slate-500 ml-1.5">
                                    • {rep.territory?.name ?? "No territory"}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isTransferring) {
                                        setTransferRepId(null);
                                      } else {
                                        setTransferRepId(rep.id);
                                        setTransferRegionId(rep.regionId ?? reg.id);
                                        setTransferTerritoryId(rep.territoryId ?? "");
                                      }
                                    }}
                                    className="text-amber-700 hover:underline font-medium"
                                  >
                                    {isTransferring ? "Cancel" : "Reassign / Transfer"}
                                  </button>
                                </div>
                              </div>

                              {isTransferring && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200">
                                  <select
                                    value={transferRegionId}
                                    onChange={(e) => {
                                      setTransferRegionId(e.target.value);
                                      setTransferTerritoryId("");
                                    }}
                                    className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                                  >
                                    <option value="">Unassigned Region</option>
                                    {regions.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={transferTerritoryId}
                                    onChange={(e) => setTransferTerritoryId(e.target.value)}
                                    disabled={!transferRegionId}
                                    className="border border-slate-300 rounded px-2 py-1 text-xs bg-white disabled:bg-slate-100"
                                  >
                                    <option value="">No territory</option>
                                    {transferTerrOptions.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.name}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleTransferUser(
                                        rep.id,
                                        transferRegionId || null,
                                        transferTerritoryId || null
                                      )
                                    }
                                    className="px-2.5 py-1 rounded bg-amber-600 text-white font-medium"
                                  >
                                    Save Transfer
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {transferableReps.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <select
                          value={selectedRepId}
                          onChange={(e) =>
                            setAssignRepByRegion((prev) => ({
                              ...prev,
                              [reg.id]: e.target.value,
                            }))
                          }
                          className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                        >
                          <option value="">Transfer rep into {reg.name}...</option>
                          {transferableReps.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.region?.name ?? "Unassigned"})
                            </option>
                          ))}
                        </select>
                        <select
                          value={selectedRepTerrId}
                          onChange={(e) =>
                            setAssignRepTerrByRegion((prev) => ({
                              ...prev,
                              [reg.id]: e.target.value,
                            }))
                          }
                          className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                        >
                          <option value="">Optional territory</option>
                          {reg.territories.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!selectedRepId}
                          onClick={() => {
                            void handleTransferUser(
                              selectedRepId,
                              reg.id,
                              selectedRepTerrId || null
                            );
                            setAssignRepByRegion((prev) => ({ ...prev, [reg.id]: "" }));
                            setAssignRepTerrByRegion((prev) => ({ ...prev, [reg.id]: "" }));
                          }}
                          className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-40"
                        >
                          Transfer Rep Here
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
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
              placeholder="Sales target (Cases)"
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
                  <th className="text-right">Target (Cases)</th>
                  <th className="text-right">Actual (Cases)</th>
                  <th className="text-right">Billed (KES)</th>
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
                        ? `KES ${t.collectionTarget.toLocaleString()}`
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
              placeholder="Category"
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

      {tab === "sync" && (
        <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Master Excel Monthly Sync
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Source path:{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                  {syncStatus?.masterExcelPath ?? "Not configured"}
                </code>
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Status:{" "}
                {syncStatus?.exists ? (
                  <span className="text-emerald-700 font-medium">
                    File found (last modified{" "}
                    {syncStatus.lastModified
                      ? new Date(syncStatus.lastModified).toLocaleString()
                      : "unknown"}
                    )
                  </span>
                ) : (
                  <span className="text-red-600 font-medium">File not found</span>
                )}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-Time Watcher:{" "}
                {liveSync?.watching ?? syncStatus?.watching ? (
                  <span className="text-emerald-700 font-medium">
                    Active (auto-syncs on workbook save
                    {(liveSync?.lastSyncedAt ?? syncStatus?.lastSyncedAt)
                      ? ` • last synced ${new Date(
                          (liveSync?.lastSyncedAt ?? syncStatus?.lastSyncedAt) as string
                        ).toLocaleString()}`
                      : ""}
                    )
                  </span>
                ) : (
                  <span className="text-slate-600 font-medium">Inactive</span>
                )}
              </p>
            </div>

            <button
              type="button"
              disabled={syncing || liveSync?.syncing || !syncStatus?.exists}
              onClick={() => void handleSyncExcel()}
              className="px-4 py-2 text-sm font-semibold rounded bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
            >
              {syncing || liveSync?.syncing ? "Syncing Excel..." : "Sync Master Excel Now"}
            </button>
          </div>

          {syncStatus && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Regions</div>
                <div className="text-lg font-bold text-slate-900">{syncStatus.counts.regions}</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Territories</div>
                <div className="text-lg font-bold text-slate-900">{syncStatus.counts.territories}</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Sales Reps</div>
                <div className="text-lg font-bold text-slate-900">{syncStatus.counts.reps}</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Rep Targets</div>
                <div className="text-lg font-bold text-slate-900">{syncStatus.counts.targets}</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">SKU Volumes</div>
                <div className="text-lg font-bold text-slate-900">
                  {syncStatus.counts.skuMonthlyVolumes}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">SKUs</div>
                <div className="text-lg font-bold text-slate-900">{syncStatus.counts.skus}</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Distributors</div>
                <div className="text-lg font-bold text-slate-900">
                  {syncStatus.counts.distributors}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Dealer Records</div>
                <div className="text-lg font-bold text-slate-900">
                  {syncStatus.counts.dealerPerformances}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Collection Rows</div>
                <div className="text-lg font-bold text-slate-900">
                  {syncStatus.counts.distributorCollections}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                <div className="text-slate-500">Weekly Rows</div>
                <div className="text-lg font-bold text-slate-900">
                  {syncStatus.counts.weeklySales}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
