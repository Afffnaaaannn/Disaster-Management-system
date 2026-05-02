'use client';

import { createContext, useContext, useMemo, useState, useRef, ReactNode, useEffect } from "react";
import { api } from "@/lib/api-client";

export type AppRole = "admin" | "operator" | "field_officer" | "warehouse" | "finance";

export const ROLE_LABELS: Record<AppRole, string> = {
  admin:        "Administrator",
  operator:     "Emergency Operator",
  field_officer:"Field Officer",
  warehouse:    "Warehouse Manager",
  finance:      "Finance Officer",
};

export const ROLE_PERMISSIONS: Record<AppRole, string[]> = {
  admin:         [],
  operator:      ["/dashboard", "/incidents", "/hospital", "/deployments", "/analytics", "/approvals"],
  field_officer: ["/dashboard", "/field", "/analytics"],
  warehouse:     ["/dashboard", "/resources", "/analytics", "/approvals"],
  finance:       ["/dashboard", "/finance", "/analytics", "/approvals"],
};

interface AppUser {
  id: string;
  email: string;
  display_name?: string;
  role: AppRole;
}

interface AppContextValue {
  user: AppUser | null;
  role: AppRole | null;
  roles: AppRole[];
  loading: boolean;
  session: AppUser | null;
  setSession: (user: AppUser | null) => void;
  refreshSession: () => Promise<void>;
  disasterMode: boolean;
  toggleDisasterMode: () => void;
  userName: string;
  signOut: () => Promise<void>;
  canAccess: (path: string) => boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser]               = useState<AppUser | null>(null);
  const [loading, setLoading]         = useState(true);
  const [disasterMode, setDisasterMode] = useState(false);

  // Generation counter: prevents stale in-flight /auth/me responses from
  // overwriting state that was explicitly set via setSession after sign-in.
  const refreshGenRef = useRef(0);

  const refreshSession = async () => {
    const gen = ++refreshGenRef.current;
    try {
      const { user: u } = await api.auth.me();
      if (gen === refreshGenRef.current) setUser(u);
    } catch {
      if (gen === refreshGenRef.current) setUser(null);
    }
  };

  useEffect(() => {
    refreshSession().finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("disaster-mode", disasterMode);
  }, [disasterMode]);

  const signOut = async () => {
    await api.auth.signOut();
    refreshGenRef.current++;
    setUser(null);
  };

  const value = useMemo<AppContextValue>(() => ({
    user,
    role:   user?.role ?? null,
    roles:  user?.role ? [user.role] : [],
    loading,
    session: user,
    setSession: (u: AppUser | null) => {
      // Invalidate any in-flight refreshSession so it won't overwrite this
      refreshGenRef.current++;
      // Clear loading immediately — don't wait for the in-flight /me request
      setLoading(false);
      setUser(u);
    },
    refreshSession,
    disasterMode,
    toggleDisasterMode: () => setDisasterMode(v => !v),
    userName: user?.display_name || user?.email?.split("@")[0] || "Operator",
    signOut,
    canAccess: (path: string) => {
      if (!user?.role) return false;
      if (user.role === "admin") return true;
      return ROLE_PERMISSIONS[user.role].includes(path);
    },
  }), [user, loading, disasterMode]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export function useSetUser() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useSetUser must be used within AppProvider");
  return ctx;
}
