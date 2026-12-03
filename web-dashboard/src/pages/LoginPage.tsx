import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types/sfa";

export function defaultRouteForRole(role: UserRole): string {
  if (role === "rep") return "/rep";
  if (role === "regional_manager") return "/manager";
  if (role === "national_manager" || role === "csuite" || role === "admin") {
    return "/executive";
  }
  return "/rep";
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(phone, password);
      navigate(defaultRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md space-y-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white p-6 rounded-xl shadow border border-slate-200 space-y-4"
        >
          <div className="text-center">
            <img
              src="/rv-brewing-logo.png"
              alt="Rift Valley Brewing Company"
              className="h-20 w-20 mx-auto object-contain mb-3"
            />
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-600">
              RV Brewing
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Sales Force Automation
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Sign in with your registered phone number and password
            </p>
          </div>

          {error && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
              {error}
            </div>
          )}

          <div>
            <label
              className="block text-sm font-medium text-slate-700 mb-1"
              htmlFor="phone"
            >
              Phone Number
            </label>
            <input
              id="phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="0700000000"
            />
          </div>

          <div>
            <label
              className="block text-sm font-medium text-slate-700 mb-1"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2.5 rounded-md text-sm disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="bg-white/80 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
          <div className="font-semibold text-slate-800 mb-1">
            Role Test Logins (password: <code>changeme123</code>)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            <span>Admin: <code>0700000000</code></span>
            <span>C-Suite: <code>0700000001</code></span>
            <span>National Mgr: <code>0700000002</code></span>
            <span>Central RM: <code>0700000003</code></span>
            <span>Western RM: <code>0700000004</code></span>
            <span>Eastern RM: <code>0700000005</code></span>
            <span>Rep (Florence): <code>0700000010</code></span>
            <span>Rep (Daniel): <code>0700000011</code></span>
          </div>
        </div>
      </div>
    </div>
  );
}
