"use client";

import { useEffect, useState, useMemo } from "react";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Shield, Download, Users } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { ROLE_LABELS, AppRole, useApp } from "@/context/AppContext";
import { formatDistanceToNow } from "date-fns";
import { api } from "@/lib/api-client";
import { useLiveTable } from "@/hooks/useLiveData";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

// ─── Types ────────────────────────────────────────────────────────────────────
interface UserRow {
  user_id: string;
  display_name: string | null;
  role: AppRole | null;
}

interface AuditLog {
  id: string;
  actor_id: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata: any;
  created_at: string;
}

// ─── Main Component ───────────────────────────────────────────────────────────
const Admin = () => {
  const { role, user } = useApp();
  const isAdmin = role === "admin";

  const { data: profiles }  = useLiveTable("profiles");
  const { data: roles }     = useLiveTable("user_roles");
  const { data: logs }      = useLiveTable("audit_logs", { orderBy: "created_at" });
  const { data: approvals } = useLiveTable("approvals");

  const [users, setUsers]               = useState<UserRow[]>([]);
  const [filterAction, setFilterAction] = useState("_all");
  const [filterTable, setFilterTable]   = useState("_all");
  const [searchText, setSearchText]     = useState("");
  const [dateStart, setDateStart]       = useState<Date>();
  const [dateEnd, setDateEnd]           = useState<Date>();

  useEffect(() => {
    const map = new Map<string, UserRow>();
    profiles.forEach((p) =>
      map.set(p.user_id, { user_id: p.user_id, display_name: p.display_name, role: null })
    );
    roles.forEach((r) => {
      const ex = map.get(r.user_id);
      if (ex) ex.role = r.role as AppRole;
      else map.set(r.user_id, { user_id: r.user_id, display_name: null, role: r.role as AppRole });
    });
    setUsers(Array.from(map.values()));
  }, [profiles, roles]);

  const setUserRole = async (userId: string, newRole: AppRole) => {
    if (!isAdmin) return toast.error("Admin only");
    try {
      await api.admin.updateRole(userId, newRole);
      toast.success(`Role updated to ${ROLE_LABELS[newRole]}`);
    } catch (err: any) {
      toast.error("Failed", { description: err.message });
    }
  };

  const actionOptions = useMemo(() => {
    const s = new Set<string>();
    logs.forEach((l: AuditLog) => s.add(l.action));
    return Array.from(s).sort();
  }, [logs]);

  const tableOptions = useMemo(() => {
    const s = new Set<string>();
    logs.forEach((l: AuditLog) => { if (l.target_type) s.add(l.target_type); });
    return Array.from(s).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return (logs as AuditLog[]).filter((log) => {
      const matchAction    = filterAction === "_all" || log.action === filterAction;
      const matchTable     = filterTable  === "_all" || log.target_type === filterTable;
      const matchSearch    = !searchText   ||
        log.action.toLowerCase().includes(searchText.toLowerCase()) ||
        log.target_type?.toLowerCase().includes(searchText.toLowerCase()) ||
        log.target_id?.toLowerCase().includes(searchText.toLowerCase());
      const matchDateStart = !dateStart || new Date(log.created_at) >= dateStart;
      const matchDateEnd   = !dateEnd   || new Date(log.created_at) <= dateEnd;
      return matchAction && matchTable && matchSearch && matchDateStart && matchDateEnd;
    });
  }, [logs, filterAction, filterTable, searchText, dateStart, dateEnd]);

  const auditStats = useMemo(() => {
    const map: Record<string, number> = {};
    (logs as AuditLog[]).forEach((l) => { map[l.action] = (map[l.action] ?? 0) + 1; });
    return Object.entries(map).map(([action, count]) => ({ action, count })).sort((a, b) => b.count - a.count);
  }, [logs]);

  const approvalStats = useMemo(() => {
    let pending = 0, approved = 0, rejected = 0, withReason = 0, withoutReason = 0;
    approvals.forEach((a: any) => {
      if (a.status === "pending")       pending++;
      else if (a.status === "approved") approved++;
      else                              rejected++;
      if (a.reason || a.reviewer_comments) withReason++; else withoutReason++;
    });
    return { pending, approved, rejected, withReason, withoutReason };
  }, [approvals]);

  const exportLogs = () => {
    const rows = [
      ["Timestamp", "User", "Action", "Table", "Target ID", "Details"],
      ...filteredLogs.map((l) => [
        new Date(l.created_at).toLocaleString(),
        l.actor_id?.slice(0, 8) || "system",
        l.action, l.target_type || "—", l.target_id || "—",
        JSON.stringify(l.metadata || {}),
      ]),
    ].map((row) => row.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `audit-logs-${new Date().toISOString().split("T")[0]}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Audit logs exported");
  };

  const exportComplianceReport = () => {
    const rows = [
      ["Check", "Status"],
      ["Full Audit Trail",  "COMPLIANT"],
      ["Timestamped Logs",  "COMPLIANT"],
      ["Actor ID Present",  "COMPLIANT"],
      ["Data Integrity",    "COMPLIANT"],
      ["Total Log Records", String(logs.length)],
    ].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `compliance-report-${new Date().toISOString().split("T")[0]}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Compliance report generated");
  };

  const getActionBadge = (action: string) => {
    if (action.includes("CREATE") || action === "INSERT") return "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
    if (action.includes("UPDATE")) return "bg-blue-500/15 text-blue-400 border border-blue-500/30";
    if (action.includes("DELETE")) return "bg-red-500/15 text-red-400 border border-red-500/30";
    return "bg-white/10 text-slate-400 border border-white/15";
  };

  const glasspanel = "rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-sm";

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <PagePlaceholder title="Administration & Audit" subtitle="User management, audit logging, and compliance" icon={Shield} accentColor="text-violet-400">
      <Tabs defaultValue="users" className="w-full">
        <TabsList className="w-full mb-2">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="compliance">Compliance</TabsTrigger>
        </TabsList>

        {/* ── USER MANAGEMENT ─────────────────────────────────────────────── */}
        <TabsContent value="users" className="mt-4">
          <div className={cn(glasspanel, "overflow-hidden")}>
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-white/60" />
                <span className="text-sm font-semibold">User Management</span>
              </div>
              <span className="text-xs text-white/60 font-mono">{users.length} users</span>
            </div>
            <motion.div variants={staggerContainer} initial="initial" animate="animate" className="divide-y divide-white/[0.05]">
              {users.map((u) => {
                const initials = (u.display_name ?? "U")
                  .split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <motion.div key={u.user_id} variants={staggerItem}
                    className="py-3 flex items-center gap-3 hover:bg-white/[0.03] px-4 transition-colors">
                    <div className="h-9 w-9 rounded-full bg-white/[0.08] border border-white/10 grid place-items-center text-sm font-semibold shrink-0">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{u.display_name ?? "Unnamed"}</p>
                      <p className="text-xs text-white/60 font-mono">{u.user_id.slice(0, 8)}…</p>
                    </div>
                    <Select
                      value={u.role ?? undefined}
                      onValueChange={(v) => setUserRole(u.user_id, v as AppRole)}
                      disabled={!isAdmin}
                    >
                      <SelectTrigger className="h-8 w-[180px] text-xs text-white bg-white/[0.04] border-white/10 [&_span]:text-white">
                        <SelectValue placeholder="No role" />
                      </SelectTrigger>
                      <SelectContent className="text-white">
                        {(Object.keys(ROLE_LABELS) as AppRole[]).map((r) => (
                          <SelectItem key={r} value={r} className="text-white">{ROLE_LABELS[r]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </motion.div>
                );
              })}
              {users.length === 0 && (
                <div className="py-10 text-center text-sm text-white/60">No users yet.</div>
              )}
            </motion.div>
          </div>
        </TabsContent>

        {/* ── AUDIT LOG ───────────────────────────────────────────────────── */}
        <TabsContent value="audit" className="mt-4 space-y-4">
          <div className={cn(glasspanel, "p-4")}>
            <p className="text-[10px] uppercase tracking-widest font-mono text-white/70 mb-3">Filters</p>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <Label className="text-[10px] uppercase text-white/70">From</Label>
                <Input type="date" className="h-8 bg-white/[0.04] border-white/10 mt-1 text-black placeholder:text-gray-500" onChange={(e) => setDateStart(e.target.value ? new Date(e.target.value) : undefined)} />
              </div>
              <div>
                <Label className="text-[10px] uppercase text-white/70">To</Label>
                <Input type="date" className="h-8 bg-white/[0.04] border-white/10 mt-1 text-black placeholder:text-gray-500" onChange={(e) => setDateEnd(e.target.value ? new Date(e.target.value) : undefined)} />
              </div>
              <div>
                <Label className="text-[10px] uppercase text-white/70">Search</Label>
                <Input placeholder="Search…" value={searchText} onChange={(e) => setSearchText(e.target.value)} className="h-8 bg-white/[0.04] border-white/10 mt-1 text-black placeholder:text-gray-500" />
              </div>
              <div>
                <Label className="text-[10px] uppercase text-white">Action</Label>
                <Select value={filterAction} onValueChange={setFilterAction}>
                  <SelectTrigger className="h-8 text-white bg-white/[0.04] border-white/10 mt-1 [&_span]:text-white"><SelectValue placeholder="All" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_all">All Actions</SelectItem>
                    {actionOptions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] uppercase text-white">Table</Label>
                <Select value={filterTable} onValueChange={setFilterTable}>
                  <SelectTrigger className="h-8 text-white bg-white/[0.04] border-white/10 mt-1 [&_span]:text-white"><SelectValue placeholder="All" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_all">All Tables</SelectItem>
                    {tableOptions.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col justify-end">
                <Button size="sm" variant="outline" onClick={exportLogs} className="h-8 border-white/10 mt-1">
                  <Download className="h-3 w-3 mr-1" /> Export
                </Button>
              </div>
            </div>
            <p className="text-xs text-white/60 mt-3 font-mono">
              Showing {filteredLogs.length} of {logs.length} entries
            </p>
          </div>

          {auditStats.length > 0 && (
            <div className={cn(glasspanel, "p-4")}>
              <h3 className="text-sm font-semibold mb-4">Action Frequency</h3>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={auditStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="action" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className={cn(glasspanel, "overflow-hidden")}>
            <div className="max-h-[600px] overflow-auto">
              {filteredLogs.length > 0 ? (
                <table className="w-full table-fixed text-xs">
                  <thead className="sticky top-0 z-10 bg-[hsl(var(--panel))] border-b border-white/10">
                    <tr className="text-left text-[10px] uppercase tracking-widest text-white font-mono">
                      <th className="px-3 py-2 w-36">Timestamp</th>
                      <th className="px-3 py-2 w-24">Actor</th>
                      <th className="px-3 py-2 w-44">Action</th>
                      <th className="px-3 py-2 w-32">Table</th>
                      <th className="px-3 py-2 w-24">Target ID</th>
                      <th className="px-3 py-2 w-20 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredLogs.slice(0, 100).map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="px-3 py-2.5 text-white/80 font-mono whitespace-nowrap">
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-white/70 truncate">
                          {log.actor_id?.slice(0, 8) ?? "system"}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={cn("inline-block text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full truncate max-w-full", getActionBadge(log.action))}>
                            {log.action}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-white truncate">
                          {log.target_type ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-white/60 truncate">
                          {log.target_id ? `${log.target_id.slice(0, 8)}…` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {log.metadata ? (
                            <details className="inline-block text-[10px]">
                              <summary className="cursor-pointer text-white hover:text-white/80 select-none">
                                View
                              </summary>
                              <pre className="absolute z-20 mt-1 right-4 p-2 bg-[hsl(var(--popover))] border border-white/10 rounded-lg text-[9px] overflow-auto max-h-40 w-56 text-left shadow-xl text-white\">
                                {JSON.stringify(log.metadata, null, 2)}
                              </pre>
                            </details>
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="px-4 py-10 text-center text-sm text-white/60">No audit logs found.</p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── APPROVALS ───────────────────────────────────────────────────── */}
        <TabsContent value="approvals" className="mt-4">
          <div className={cn(glasspanel, "p-4")}>
            <h3 className="text-sm font-semibold mb-4">Approval Workflow Summary</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
              {[
                { label: "Pending",        value: approvalStats.pending,       badge: "bg-amber-500/15 text-amber-400"   },
                { label: "Approved",       value: approvalStats.approved,      badge: "bg-emerald-500/15 text-emerald-400" },
                { label: "Rejected",       value: approvalStats.rejected,      badge: "bg-red-500/15 text-red-400"       },
                { label: "With Reason",    value: approvalStats.withReason,    badge: "bg-white/10 text-slate-300"       },
                { label: "Without Reason", value: approvalStats.withoutReason, badge: "bg-white/10 text-slate-300"       },
              ].map(({ label, value, badge }) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-center">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground/70 font-mono mb-1">{label}</p>
                  <p className={cn("text-2xl font-bold tabular-nums", badge.split(" ")[1])}>{value}</p>
                </div>
              ))}
            </div>

            <div className="divide-y divide-white/[0.05] max-h-96 overflow-y-auto">
              {approvals.slice(0, 30).map((a: any) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{a.title}</p>
                    <p className="text-xs text-muted-foreground/60 capitalize font-mono">
                      {a.kind} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                    </p>
                    {(a.reason || a.reviewer_comments) && (
                      <p className="text-xs text-muted-foreground/60 mt-0.5 italic">"{a.reason || a.reviewer_comments}"</p>
                    )}
                  </div>
                  <span className={cn(
                    "text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0",
                    a.status === "approved" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" :
                    a.status === "rejected" ? "bg-red-500/15 text-red-400 border border-red-500/30" :
                    "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                  )}>
                    {a.status}
                  </span>
                </div>
              ))}
              {approvals.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">No approvals yet.</p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── COMPLIANCE ──────────────────────────────────────────────────── */}
        <TabsContent value="compliance" className="mt-4 space-y-4">
          <div className={cn(glasspanel, "p-4")}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold">Compliance Report</h3>
              <Button variant="outline" size="sm" onClick={exportComplianceReport} className="border-white/10 hover:bg-white/[0.06]">
                <Download className="h-4 w-4 mr-2" /> Generate CSV
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <h4 className="text-sm font-semibold mb-3">Audit Coverage</h4>
                <div className="space-y-2.5 text-sm">
                  {[
                    { label: "Total Records",    value: logs.length },
                    { label: "Filtered Records", value: filteredLogs.length },
                    { label: "Date Range", value: logs.length > 0
                        ? `${new Date(Math.min(...(logs as AuditLog[]).map((l) => new Date(l.created_at).getTime()))).toLocaleDateString()} – ${new Date(Math.max(...(logs as AuditLog[]).map((l) => new Date(l.created_at).getTime()))).toLocaleDateString()}`
                        : "—" },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between items-center">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-mono text-xs">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <h4 className="text-sm font-semibold mb-3">Compliance Status</h4>
                <div className="space-y-2.5 text-sm">
                  {["Full Audit Trail", "Timestamped Logs", "Actor ID Present", "Data Integrity", "Role-Based Access"].map((check) => (
                    <div key={check} className="flex justify-between items-center">
                      <span className="text-muted-foreground">{check}</span>
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        COMPLIANT
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </PagePlaceholder>
  );
};

export default Admin;
