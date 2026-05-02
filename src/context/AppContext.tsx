'use client';

import { createContext, useContext, useMemo, useState, ReactNode, useEffect } from "react";
import { api } from "@/lib/api-client";

export type AppRole = "admin" | "operator" | "field_officer" | "warehouse" | "finance";

export const ROLE_LABELS: Record<AppRole, string> = {
  admin:        "Administrator",
  operator:     "Emergency Operator",
  field_officer:"Field Officer",
  warehouse:    "Warehouse Manager",
  finance:      "Finance Officer",
};

// Single source of truth for which routes each role may access.
// admin is handled separately (sees everything).
export const ROLE_PERMISSIONS: Record<AppRole, string[]> = {
  admin:         [],  // wildcard — handled in canAccess()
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
  session: AppUser | null; // alias for compatibility
  refreshSession: () => Promise<void>;
  disasterMode: boolean;
  toggleDisasterMode: () => void;
  userName: string;
  signOut: () => Promise<void>;
  /** Returns true when the current role is allowed to navigate to `path`. */
  canAccess: (path: string) => boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser]               = useState<AppUser | null>(null);
  const [loading, setLoading]         = useState(true);
  const [disasterMode, setDisasterMode] = useState(false);

  const refreshSession = async () => {
    try {
      const { user: u } = await api.auth.me();
      setUser(u);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle("disaster-mode", disasterMode);
  }, [disasterMode]);

  // Check if user is already logged in on mount
  useEffect(() => {
    refreshSession()
      .finally(() => setLoading(false));
  }, []);

  const signOut = async () => {
    await api.auth.signOut();
    setUser(null);
  };

  const value = useMemo<AppContextValue>(() => ({
    user,
    role:   user?.role ?? null,
    roles:  user?.role ? [user.role] : [],
    loading,
    session: user, // alias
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

// Helper to update user after login
export function useSetUser() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useSetUser must be used within AppProvider");
  return ctx;
}
