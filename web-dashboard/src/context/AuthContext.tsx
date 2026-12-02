import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import {
  clearTokens,
  getCurrentUser,
  getToken,
  login as apiLogin,
  logout as apiLogout,
} from "../lib/api";
import type { UserProfile } from "../types/sfa";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (phone: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }

    getCurrentUser()
      .then((profile) => setUser(profile))
      .catch(() => {
        clearTokens();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(phone: string, password: string): Promise<UserProfile> {
    const profile = await apiLogin(phone, password);
    setUser(profile);
    return profile;
  }

  async function logout(): Promise<void> {
    await apiLogout();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
