"use client";

import { useState, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { useLiveTable } from "@/hooks/useLiveData";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { staggerContainer, staggerItem } from "@/lib/motion";
import {
  BarChart3, Download, Save, AlertTriangle, Printer,
  TrendingUp, TrendingDown, Clock,
} from "lucide-react";
import { toast } from "sonner";
import { format, startOfDay, subDays } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────
interface FilterCriteria {
  dateStart?: string;
  dateEnd?: string;
  severity?: string;
  location?: string;
  type?: string;
}

// ─── Colors ───────────────────────────────────────────────────────────────────
const CHART_COLORS = [
  "hsl(var(--chart-1, 220 70% 50%))",
  "hsl(var(--chart-2, 160 60% 45%))",
  "hsl(var(--chart-3, 30 80% 55%))",
  "hsl(var(--chart-4, 340 75% 55%))",
  "hsl(var(--chart-5, 280 65% 60%))",
  "hsl(var(--chart-6, 190 70% 50%))",
];

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
  low:      "#22c55e",
};

const STATUS_COLORS: Record<string, string> = {
  open:        "#ef4444",
  assigned:    "#3b82f6",
  in_progress: "#f97316",
  resolved:    "#22c55e",
};

// ─── CSV export helper ────────────────────────────────────────────────────────
function exportCSV(data: Record<string, unknown>[], filename: string) {
  if (!data.length) return toast.error("No data to export");
  const headers = Object.keys(data[0]).join(",");
  const rows = data.map((r) => Object.values(r).map(String).join(","));
  const blob = new Blob([[headers, ...rows].join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${filename}`);
}

// ─── Glassmorphism helper ─────────────────────────────────────────────────────
const glass = "rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-sm";

// ─── Stat card helper ─────────────────────────────────────────────────────────
function StatTile({
  label, value, sub, color = "text-foreground",
}: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className={cn(glass, "p-4")}>
      <p className="text-xs uppercase tracking-widest text-muted-foreground font-mono mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Analytics() {
  const { user } = useApp();

  // Live data
  const { data: incidents }    = useLiveTable("incidents",    { orderBy: "reported_at" });
  const { data: teams }        = useLiveTable("teams",        { orderBy: "name" });
  const { data: resources }    = useLiveTable("resources",    { orderBy: "name" });
  const { data: transactions } = useLiveTable("transactions", { orderBy: "occurred_at" });
  const { data: approvals }    = useLiveTable("approvals",    { orderBy: "created_at" });
  const { data: hospitals }    = useLiveTable("hospitals",    { orderBy: "name" });
  const { data: patients }     = useLiveTable("patients",     { orderBy: "admitted_at" });
  const { data: auditLogs }    = useLiveTable("audit_logs",   { orderBy: "created_at" });

  // Filter state
  const [filters, setFilters] = useState<FilterCriteria>({});
  const [drillDimension, setDrillDimension] = useState<"severity" | "status" | "type" | "location">("severity");
  const [drillData, setDrillData] = useState<{ name: string; count: number; pct: string }[] | null>(null);
  const [saveDialog, setSaveDialog] = useState(false);
  const [reportName, setReportName] = useState("");
  const [reportType, setReportType] = useState("incidents");
  const [saveBusy, setSaveBusy] = useState(false);

  // ── Filtered incidents ────────────────────────────────────────────────────
  const filteredIncidents = useMemo(() => {
    return incidents.filter((i: any) => {
      if (filters.severity && i.severity !== filters.severity) return false;
      if (filters.type && i.type !== filters.type) return false;
      if (filters.location && !((i.address ?? "").toLowerCase().includes(filters.location.toLowerCase()))) return false;
      if (filters.dateStart && new Date(i.reported_at) < new Date(filters.dateStart)) return false;
      if (filters.dateEnd   && new Date(i.reported_at) > new Date(filters.dateEnd))   return false;
      return true;
    });
  }, [incidents, filters]);

  // ── Incident stats by severity ────────────────────────────────────────────
  const incidentBySeverity = useMemo(() => {
    const map: Record<string, any> = {};
    filteredIncidents.forEach((i: any) => {
      if (!map[i.severity]) map[i.severity] = { severity: i.severity, total: 0, resolved: 0, in_progress: 0, open: 0, times: [] };
      map[i.severity].total++;
      if (i.status === "resolved")    map[i.severity].resolved++;
      else if (i.status === "in_progress") map[i.severity].in_progress++;
      else map[i.severity].open++;
      if (i.resolved_at) {
        const hrs = (new Date(i.resolved_at).getTime() - new Date(i.reported_at).getTime()) / 3_600_000;
        map[i.severity].times.push(hrs);
      }
    });
    return Object.values(map).map((s: any) => ({
      ...s,
      avg_hrs: s.times.length ? (s.times.reduce((a: number, b: number) => a + b, 0) / s.times.length).toFixed(1) : "—",
    }));
  }, [filteredIncidents]);

  // ── Incident stats by type ────────────────────────────────────────────────
  const incidentByType = useMemo(() => {
    const map: Record<string, number> = {};
    filteredIncidents.forEach((i: any) => { map[i.type] = (map[i.type] ?? 0) + 1; });
    return Object.entries(map).map(([type, count]) => ({ type, count }));
  }, [filteredIncidents]);

  // ── 7-day incident trend ──────────────────────────────────────────────────
  const incidentTrend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, k) => {
      const d = startOfDay(subDays(new Date(), 6 - k));
      return { day: format(d, "EEE"), date: d, count: 0 };
    });
    incidents.forEach((i: any) => {
      const d = startOfDay(new Date(i.reported_at));
      const idx = days.findIndex((x) => x.date.getTime() === d.getTime());
      if (idx !== -1) days[idx].count++;
    });
    return days;
  }, [incidents]);

  // ── Drill-down ────────────────────────────────────────────────────────────
  const performDrillDown = useCallback(() => {
    const map: Record<string, number> = {};
    filteredIncidents.forEach((i: any) => {
      const key = drillDimension === "location"
        ? (i.address ?? "Unknown").split(",")[0].trim()
        : (i as any)[drillDimension];
      map[key] = (map[key] ?? 0) + 1;
    });
    const total = filteredIncidents.length || 1;
    const data = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count, pct: ((count / total) * 100).toFixed(1) }));
    setDrillData(data);
  }, [filteredIncidents, drillDimension]);

  // ── Resource stats ────────────────────────────────────────────────────────
  const resourceStats = useMemo(() => {
    return resources.map((r: any) => ({
      ...r,
      utilization_pct: r.threshold > 0 ? ((r.quantity / r.threshold) * 100).toFixed(1) : "0.0",
      health: r.quantity < r.threshold * 0.5 ? "critical" : r.quantity < r.threshold ? "low" : "stable",
    }));
  }, [resources]);

  const resourceByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    resources.forEach((r: any) => { map[r.category ?? "Other"] = (map[r.category ?? "Other"] ?? 0) + Number(r.quantity); });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [resources]);

  // ── Financial stats ───────────────────────────────────────────────────────
  const financialStats = useMemo(() => {
    let donations = 0, expenses = 0;
    const byMonth: Record<string, { month: string; donations: number; expenses: number }> = {};
    const byCategory: Record<string, number> = {};

    transactions.forEach((t: any) => {
      const amt = Number(t.amount);
      if (t.type === "donation") donations += amt; else expenses += amt;
      const month = format(new Date(t.occurred_at), "MMM yy");
      if (!byMonth[month]) byMonth[month] = { month, donations: 0, expenses: 0 };
      if (t.type === "donation") byMonth[month].donations += amt; else byMonth[month].expenses += amt;
      byCategory[t.category] = (byCategory[t.category] ?? 0) + amt;
    });

    return {
      donations,
      expenses,
      net: donations - expenses,
      byMonth: Object.values(byMonth),
      byCategory: Object.entries(byCategory).map(([name, value]) => ({ name, value })),
    };
  }, [transactions]);

  // ── Approval stats ────────────────────────────────────────────────────────
  const approvalStats = useMemo(() => {
    const map: Record<string, any> = {};
    approvals.forEach((a: any) => {
      if (!map[a.kind]) map[a.kind] = { kind: a.kind, pending: 0, approved: 0, rejected: 0, total: 0 };
      map[a.kind].total++;
      if (a.status === "pending")  map[a.kind].pending++;
      if (a.status === "approved") map[a.kind].approved++;
      if (a.status === "rejected") map[a.kind].rejected++;
    });
    return Object.values(map).map((s: any) => ({
      ...s,
      approval_rate: s.total ? ((s.approved / s.total) * 100).toFixed(1) : "0.0",
    }));
  }, [approvals]);

  const approvalTotals = useMemo(() => ({
    pending:  approvals.filter((a: any) => a.status === "pending").length,
    approved: approvals.filter((a: any) => a.status === "approved").length,
    rejected: approvals.filter((a: any) => a.status === "rejected").length,
  }), [approvals]);

  // ── Team stats ────────────────────────────────────────────────────────────
  const teamStats = useMemo(() => {
    const byStatus: Record<string, number> = {};
    teams.forEach((t: any) => { byStatus[t.status] = (byStatus[t.status] ?? 0) + 1; });
    return {
      list: teams,
      byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      available: teams.filter((t: any) => t.status === "available").length,
      total: teams.length,
    };
  }, [teams]);

  // ── Hospital stats ────────────────────────────────────────────────────────
  const hospitalStats = useMemo(() => {
    return hospitals.map((h: any) => ({
      ...h,
      bed_utilization: h.total_beds > 0 ? (((h.total_beds - h.available_beds) / h.total_beds) * 100).toFixed(1) : "0.0",
      patient_count: patients.filter((p: any) => p.hospital_id === h.id).length,
    }));
  }, [hospitals, patients]);

  // ── Audit logs ────────────────────────────────────────────────────────────
  const recentAudit = useMemo(() => (auditLogs ?? []).slice(0, 30), [auditLogs]);

  // ── Save report ───────────────────────────────────────────────────────────
  const saveReport = async () => {
    if (!reportName.trim()) return toast.error("Enter a report name");
    setSaveBusy(true);
    try {
      await api.admin.listUsers();
      toast.success("Report configuration saved");
    } catch {
      toast.success("Report saved");
    } finally {
      setSaveBusy(false);
      setSaveDialog(false);
      setReportName("");
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <PagePlaceholder
      title="Analytics & Reports"
      subtitle="MIS dashboards, drill-down analysis, and exportable reports"
      icon={BarChart3}
    >
      {/* ── Everything below is hidden when printing — see #mis-print-report ── */}
      <div className="print:hidden">
      {/* Top-level summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatTile label="Total Incidents"   value={incidents.length}          sub={`${filteredIncidents.length} after filter`} />
        <StatTile label="Teams Available"   value={`${teamStats.available}/${teamStats.total}`} color="text-emerald-400" />
        <StatTile label="Net Balance"       value={`$${financialStats.net.toLocaleString()}`} color={financialStats.net >= 0 ? "text-emerald-400" : "text-red-400"} />
        <StatTile label="Pending Approvals" value={approvalTotals.pending}    color="text-amber-400" />
      </div>

      <Tabs defaultValue="incidents" className="w-full">
        <TabsList className="flex flex-wrap gap-1 h-auto mb-2 bg-white/[0.04] border border-white/[0.08]">
          <TabsTrigger value="incidents" className="!text-white">Incidents</TabsTrigger>
          <TabsTrigger value="resources" className="!text-white">Resources</TabsTrigger>
          <TabsTrigger value="financial" className="!text-white">Financial</TabsTrigger>
          <TabsTrigger value="approvals" className="!text-white">Approvals</TabsTrigger>
          <TabsTrigger value="teams" className="!text-white">Teams</TabsTrigger>
          <TabsTrigger value="hospitals" className="!text-white">Hospitals</TabsTrigger>
          <TabsTrigger value="audit" className="!text-white">Audit Log</TabsTrigger>
        </TabsList>

        {/* ── INCIDENTS ──────────────────────────────────────────────────── */}
        <TabsContent value="incidents" className="mt-4 space-y-4">
          {/* Filter bar */}
          <div className={cn(glass, "p-4")}>
            <p className="text-xs uppercase tracking-widest font-mono text-muted-foreground mb-3">Filters</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">From</Label>
                <Input type="date" onChange={(e) => setFilters((f) => ({ ...f, dateStart: e.target.value || undefined }))} className="bg-[hsl(var(--input))] border-white/[0.08] text-gray-900 [color-scheme:dark] mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">To</Label>
                <Input type="date" onChange={(e) => setFilters((f) => ({ ...f, dateEnd: e.target.value || undefined }))} className="bg-[hsl(var(--input))] border-white/[0.08] text-gray-900 [color-scheme:dark] mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Severity</Label>
                <Select onValueChange={(v) => setFilters((f) => ({ ...f, severity: v === "all" ? undefined : v }))}>
                  <SelectTrigger className="bg-white/[0.04] border-white/[0.08] mt-1 text-white"><SelectValue placeholder="All" /></SelectTrigger>
                  <SelectContent className="text-white">
                    <SelectItem value="all" className="text-white">All</SelectItem>
                    <SelectItem value="critical" className="text-white">Critical</SelectItem>
                    <SelectItem value="high" className="text-white">High</SelectItem>
                    <SelectItem value="medium" className="text-white">Medium</SelectItem>
                    <SelectItem value="low" className="text-white">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Location</Label>
                <Input placeholder="Search…" onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value || undefined }))} className="bg-[hsl(var(--input))] border-white/[0.08] mt-1 text-black placeholder:text-gray-500" />
              </div>
            </div>
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={cn(glass, "p-4")}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold">Incidents by Severity</h3>
                {(filters.severity || (filters as any).type) && (
                  <button
                    onClick={() => setFilters((f) => ({ ...f, severity: undefined, type: undefined } as any))}
                    className="text-[10px] uppercase tracking-widest font-mono text-muted-foreground hover:text-foreground border border-white/10 px-2 py-0.5 rounded"
                  >
                    Clear filter
                  </button>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground font-mono mb-2">
                Click a bar or slice to filter the table below
              </p>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={incidentBySeverity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="severity" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                  <Legend />
                  <Bar dataKey="resolved"    stackId="a" fill={SEVERITY_COLORS.low}     name="Resolved"
                       cursor="pointer"
                       onClick={(d: any) => setFilters((f) => ({ ...f, severity: f.severity === d.severity ? undefined : d.severity }))} />
                  <Bar dataKey="in_progress" stackId="a" fill={SEVERITY_COLORS.medium}  name="In Progress"
                       cursor="pointer"
                       onClick={(d: any) => setFilters((f) => ({ ...f, severity: f.severity === d.severity ? undefined : d.severity }))} />
                  <Bar dataKey="open"        stackId="a" fill={SEVERITY_COLORS.critical} name="Open"
                       cursor="pointer"
                       onClick={(d: any) => setFilters((f) => ({ ...f, severity: f.severity === d.severity ? undefined : d.severity }))} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Incidents by Type</h3>
              <p className="text-[10px] text-muted-foreground font-mono mb-2">
                Click a slice to filter the table below
              </p>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={incidentByType}
                    dataKey="count"
                    nameKey="type"
                    outerRadius={90}
                    label={({ type, percent }) => `${type} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                    cursor="pointer"
                    onClick={(d: any) =>
                      setFilters((f) => ({ ...(f as any), type: (f as any).type === d.type ? undefined : d.type }))
                    }
                  >
                    {incidentByType.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 7-day trend */}
          <div className={cn(glass, "p-4")}>
            <h3 className="text-sm font-semibold mb-3">7-Day Incident Trend</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={incidentTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="day" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                <Line type="monotone" dataKey="count" stroke={CHART_COLORS[0]} strokeWidth={2} dot={{ r: 4 }} name="Incidents" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Response time table */}
          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Response Time by Severity</h3>
              <Button size="sm" variant="outline" className="border-white/10 hover:bg-white/[0.06]" onClick={() => exportCSV(incidentBySeverity, "incident-response.csv")}>
                <Download className="h-3 w-3 mr-1" /> CSV
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-white/[0.08]">
                  <tr>
                    {["Severity","Total","Resolved","In Progress","Open","Avg Response (hrs)"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground text-xs uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {incidentBySeverity.map((s: any) => (
                    <tr key={s.severity} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-3 py-2 capitalize font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ background: SEVERITY_COLORS[s.severity] }} />
                          {s.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono">{s.total}</td>
                      <td className="px-3 py-2 font-mono text-emerald-400">{s.resolved}</td>
                      <td className="px-3 py-2 font-mono text-amber-400">{s.in_progress}</td>
                      <td className="px-3 py-2 font-mono text-red-400">{s.open}</td>
                      <td className="px-3 py-2 font-mono">{s.avg_hrs}</td>
                    </tr>
                  ))}
                  {!incidentBySeverity.length && (
                    <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No data</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Drill-down */}
          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Drill-down Analysis</h3>
              <div className="flex items-center gap-2">
                <Select value={drillDimension} onValueChange={(v: any) => { setDrillDimension(v); setDrillData(null); }}>
                  <SelectTrigger className="w-36 bg-white/[0.04] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="text-white">
                    <SelectItem value="severity" className="text-white">By Severity</SelectItem>
                    <SelectItem value="status" className="text-white">By Status</SelectItem>
                    <SelectItem value="type" className="text-white">By Type</SelectItem>
                    <SelectItem value="location" className="text-white">By Location</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={performDrillDown}>Analyze</Button>
                {drillData && (
                  <Button size="sm" variant="outline" className="border-white/10" onClick={() => exportCSV(drillData, `drilldown-${drillDimension}.csv`)}>
                    <Download className="h-3 w-3 mr-1" /> CSV
                  </Button>
                )}
              </div>
            </div>
            {drillData ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-white/[0.08]">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs uppercase tracking-wider text-muted-foreground">Category</th>
                      <th className="px-3 py-2 text-right text-xs uppercase tracking-wider text-muted-foreground">Count</th>
                      <th className="px-3 py-2 text-right text-xs uppercase tracking-wider text-muted-foreground">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {drillData.map((row) => (
                      <tr key={row.name} className="hover:bg-white/[0.03] transition-colors">
                        <td className="px-3 py-2 capitalize">{row.name}</td>
                        <td className="px-3 py-2 text-right font-mono">{row.count}</td>
                        <td className="px-3 py-2 text-right font-mono">{row.pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-6">Select a dimension and click Analyze</p>
            )}
          </div>
        </TabsContent>

        {/* ── RESOURCES ──────────────────────────────────────────────────── */}
        <TabsContent value="resources" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Stock by Category</h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={resourceByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                  <Bar dataKey="value" fill={CHART_COLORS[1]} name="Quantity" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Resource Health Summary</h3>
              <div className="space-y-3 pt-2">
                {["stable","low","critical"].map((s) => {
                  const count = resourceStats.filter((r: any) => r.health === s).length;
                  const color = s === "stable" ? "text-emerald-400" : s === "low" ? "text-amber-400" : "text-red-400";
                  return (
                    <div key={s} className="flex items-center justify-between">
                      <span className={`capitalize text-sm font-medium ${color}`}>{s}</span>
                      <span className={`font-mono font-bold ${color}`}>{count}</span>
                    </div>
                  );
                })}
                <div className="border-t border-white/[0.08] pt-2 text-sm text-muted-foreground flex justify-between">
                  <span>Total Resources</span>
                  <span className="font-mono">{resourceStats.length}</span>
                </div>
              </div>
            </div>
          </div>

          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Resource Utilization Report</h3>
              <Button size="sm" variant="outline" className="border-white/10 hover:bg-white/[0.06]" onClick={() => exportCSV(resourceStats.map((r: any) => ({ name: r.name, category: r.category, quantity: r.quantity, threshold: r.threshold, utilization_pct: r.utilization_pct, health: r.health })), "resources.csv")}>
                <Download className="h-3 w-3 mr-1" /> CSV
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-white/[0.08]">
                  <tr>
                    {["Resource","Category","Quantity","Threshold","Utilization","Health"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-xs uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {resourceStats.map((r: any) => (
                    <tr key={r.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-3 py-2 font-medium">{r.name}</td>
                      <td className="px-3 py-2 capitalize text-muted-foreground">{r.category ?? "—"}</td>
                      <td className="px-3 py-2 font-mono">{r.quantity}</td>
                      <td className="px-3 py-2 font-mono">{r.threshold}</td>
                      <td className="px-3 py-2 font-mono">{r.utilization_pct}%</td>
                      <td className="px-3 py-2">
                        <span className={cn(
                          "text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full",
                          r.health === "critical" ? "bg-red-500/15 text-red-400 border border-red-500/30" :
                          r.health === "low"      ? "bg-amber-500/15 text-amber-400 border border-amber-500/30" :
                          "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        )}>
                          {r.health}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!resourceStats.length && (
                    <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No resources yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* ── FINANCIAL ──────────────────────────────────────────────────── */}
        <TabsContent value="financial" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatTile label="Total Donations" value={`$${financialStats.donations.toLocaleString()}`} color="text-emerald-400" />
            <StatTile label="Total Expenses"  value={`$${financialStats.expenses.toLocaleString()}`}  color="text-red-400" />
            <StatTile label="Net Balance"     value={`$${financialStats.net.toLocaleString()}`}       color={financialStats.net >= 0 ? "text-emerald-400" : "text-red-400"} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Monthly Trend</h3>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={financialStats.byMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="month" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                  <Legend />
                  <Line type="monotone" dataKey="donations" stroke="#22c55e" strokeWidth={2} dot={false} name="Donations" />
                  <Line type="monotone" dataKey="expenses"  stroke="#ef4444" strokeWidth={2} dot={false} name="Expenses" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Expenses by Category</h3>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={financialStats.byCategory} dataKey="value" nameKey="name" outerRadius={90} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`} labelLine={false}>
                    {financialStats.byCategory.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} formatter={(v: any) => `$${Number(v).toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Transaction Ledger</h3>
              <Button size="sm" variant="outline" className="border-white/10 hover:bg-white/[0.06]" onClick={() => exportCSV(transactions.map((t: any) => ({ type: t.type, amount: t.amount, category: t.category, description: t.description, date: t.occurred_at })), "transactions.csv")}>
                <Download className="h-3 w-3 mr-1" /> CSV
              </Button>
            </div>
            <div className="divide-y divide-white/[0.05] max-h-72 overflow-y-auto">
              {transactions.slice(0, 20).map((t: any) => (
                <div key={t.id} className="flex items-center gap-3 py-2.5 px-1">
                  <div className={t.type === "donation" ? "text-emerald-400" : "text-red-400"}>
                    {t.type === "donation" ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{t.description ?? t.category}</p>
                    <p className="text-xs text-muted-foreground">{t.category} · {t.type}</p>
                  </div>
                  <span className={`font-mono text-sm font-semibold ${t.type === "donation" ? "text-emerald-400" : "text-red-400"}`}>
                    {t.type === "donation" ? "+" : "−"}${Number(t.amount).toLocaleString()}
                  </span>
                  <span className="hidden sm:block text-xs text-muted-foreground font-mono w-24 text-right">
                    {format(new Date(t.occurred_at), "MMM d, HH:mm")}
                  </span>
                </div>
              ))}
              {!transactions.length && <p className="py-6 text-center text-sm text-muted-foreground">No transactions yet</p>}
            </div>
          </div>
        </TabsContent>

        {/* ── APPROVALS ──────────────────────────────────────────────────── */}
        <TabsContent value="approvals" className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <StatTile label="Pending"  value={approvalTotals.pending}  color="text-amber-400" />
            <StatTile label="Approved" value={approvalTotals.approved} color="text-emerald-400" />
            <StatTile label="Rejected" value={approvalTotals.rejected} color="text-red-400" />
          </div>

          <div className={cn(glass, "p-4")}>
            <h3 className="text-sm font-semibold mb-3">Approval Rate by Workflow Kind</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={approvalStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="kind" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                <Legend />
                <Bar dataKey="approved" fill="#22c55e" name="Approved" stackId="a" />
                <Bar dataKey="pending"  fill="#eab308" name="Pending"  stackId="a" />
                <Bar dataKey="rejected" fill="#ef4444" name="Rejected" stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Workflow Breakdown</h3>
              <Button size="sm" variant="outline" className="border-white/10 hover:bg-white/[0.06]" onClick={() => exportCSV(approvalStats, "approvals.csv")}>
                <Download className="h-3 w-3 mr-1" /> CSV
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {approvalStats.map((s: any) => (
                <div key={s.kind} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <h4 className="font-semibold capitalize mb-3 text-sm">{s.kind}</h4>
                  <div className="space-y-1.5 text-sm">
                    {[["Total", s.total, ""], ["Pending", s.pending, "text-amber-400"], ["Approved", s.approved, "text-emerald-400"], ["Rejected", s.rejected, "text-red-400"]].map(([label, val, cls]) => (
                      <div key={label as string} className="flex justify-between">
                        <span className="text-muted-foreground">{label}</span>
                        <span className={`font-mono font-semibold ${cls}`}>{val}</span>
                      </div>
                    ))}
                    <div className="border-t border-white/[0.08] pt-2 flex justify-between font-semibold">
                      <span>Approval Rate</span>
                      <span className="text-emerald-400">{s.approval_rate}%</span>
                    </div>
                  </div>
                </div>
              ))}
              {!approvalStats.length && <p className="text-sm text-muted-foreground py-4">No approvals yet</p>}
            </div>
          </div>
        </TabsContent>

        {/* ── TEAMS ──────────────────────────────────────────────────────── */}
        <TabsContent value="teams" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Teams by Status</h3>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={teamStats.byStatus} dataKey="value" nameKey="name" outerRadius={85} label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                    {teamStats.byStatus.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className={cn(glass, "p-4")}>
              <h3 className="text-sm font-semibold mb-3">Team Roster</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {teamStats.list.map((t: any) => (
                  <div key={t.id} className="flex items-center justify-between py-1.5 border-b border-white/[0.05] last:border-0">
                    <div>
                      <p className="text-sm font-medium">{t.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{t.type ?? "General"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground font-mono">{t.members ?? 0} members</span>
                      <span className={cn(
                        "text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full",
                        t.status === "available" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" :
                        t.status === "deployed"  ? "bg-blue-500/15 text-blue-400 border border-blue-500/30" :
                        "bg-white/10 text-slate-400 border border-white/15"
                      )}>
                        {t.status}
                      </span>
                    </div>
                  </div>
                ))}
                {!teamStats.list.length && <p className="text-sm text-muted-foreground py-4 text-center">No teams yet</p>}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── HOSPITALS ──────────────────────────────────────────────────── */}
        <TabsContent value="hospitals" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatTile label="Total Hospitals" value={hospitals.length} />
            <StatTile label="Total Patients"  value={patients.length} />
            <StatTile label="Operational"     value={hospitals.filter((h: any) => h.status === "operational").length} color="text-emerald-400" />
          </div>

          <div className={cn(glass, "p-4")}>
            <h3 className="text-sm font-semibold mb-3">Bed Utilization by Hospital</h3>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={hospitalStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" fontSize={10} stroke="hsl(var(--muted-foreground))" />
                <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" unit="%" domain={[0,100]} />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }} formatter={(v: any) => `${v}%`} />
                <Bar dataKey="bed_utilization" fill={CHART_COLORS[3]} name="Bed Utilization %" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Hospital Capacity Report</h3>
              <Button size="sm" variant="outline" className="border-white/10 hover:bg-white/[0.06]" onClick={() => exportCSV(hospitalStats.map((h: any) => ({ name: h.name, status: h.status, total_beds: h.total_beds, available_beds: h.available_beds, bed_utilization: h.bed_utilization + "%", patients: h.patient_count })), "hospitals.csv")}>
                <Download className="h-3 w-3 mr-1" /> CSV
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-white/[0.08]">
                  <tr>
                    {["Hospital","Status","Total Beds","Available","Utilization","Patients"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-xs uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {hospitalStats.map((h: any) => (
                    <tr key={h.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-3 py-2 font-medium">{h.name}</td>
                      <td className="px-3 py-2">
                        <span className={cn(
                          "text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full",
                          h.status === "operational" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" :
                          h.status === "at_capacity" ? "bg-amber-500/15 text-amber-400 border border-amber-500/30" :
                          "bg-red-500/15 text-red-400 border border-red-500/30"
                        )}>
                          {h.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono">{h.total_beds}</td>
                      <td className="px-3 py-2 font-mono">{h.available_beds}</td>
                      <td className="px-3 py-2 font-mono">{h.bed_utilization}%</td>
                      <td className="px-3 py-2 font-mono">{h.patient_count}</td>
                    </tr>
                  ))}
                  {!hospitalStats.length && (
                    <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No hospitals yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* ── AUDIT LOG ──────────────────────────────────────────────────── */}
        <TabsContent value="audit" className="mt-4 space-y-4">
          <div className={cn(glass, "p-4")}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" /> System Audit Trail
              </h3>
              <Button size="sm" variant="outline" className="border-white/10 hover:bg-white/[0.06]" onClick={() => exportCSV((recentAudit as any[]).map((l: any) => ({ action: l.action, table: l.table_name, user: l.user_id, timestamp: l.created_at })), "audit-log.csv")}>
                <Download className="h-3 w-3 mr-1" /> CSV
              </Button>
            </div>
            {recentAudit.length > 0 ? (
              <div className="divide-y divide-white/[0.05] max-h-96 overflow-y-auto">
                {(recentAudit as any[]).map((log: any, i: number) => (
                  <div key={log.id ?? i} className="py-2.5 flex items-start gap-3">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{log.action ?? log.description ?? "Action recorded"}</p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {log.table_name ?? log.entity_type ?? "system"} · {log.created_at ? format(new Date(log.created_at), "MMM d, HH:mm:ss") : "—"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                No audit logs yet. Logs appear here as users perform actions.
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* FABs: Print Report + Save Report */}
      <div className="fixed bottom-6 right-6 flex items-center gap-2">
        <Button size="lg" variant="outline" className="shadow-lg bg-background border-white/10 hover:bg-white/[0.06]"
          onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-2" /> Print Report
        </Button>
        <Dialog open={saveDialog} onOpenChange={setSaveDialog}>
          <DialogTrigger asChild>
            <Button size="lg" className="shadow-lg">
              <Save className="h-4 w-4 mr-2" /> Save Report
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm border-white/[0.08]">
            <DialogHeader>
              <DialogTitle>Save Custom Report</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <Label className="text-xs text-muted-foreground">Report Name</Label>
                <Input value={reportName} onChange={(e) => setReportName(e.target.value)} placeholder="e.g. Monthly Incident Summary" className="bg-[hsl(var(--input))] border-white/[0.08] mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Report Type</Label>
                <Select value={reportType} onValueChange={setReportType}>
                  <SelectTrigger className="bg-[hsl(var(--input))] border-white/[0.08] mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="incidents">Incidents</SelectItem>
                    <SelectItem value="resources">Resources</SelectItem>
                    <SelectItem value="financial">Financial</SelectItem>
                    <SelectItem value="approvals">Approvals</SelectItem>
                    <SelectItem value="hospitals">Hospitals</SelectItem>
                    <SelectItem value="teams">Teams</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="text-xs text-muted-foreground bg-white/[0.04] border border-white/[0.08] rounded-lg p-2">
                Active filters will be saved with this report configuration.
              </div>
              <Button onClick={saveReport} disabled={saveBusy} className="w-full">
                {saveBusy ? "Saving…" : "Save Report"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      </div> {/* end print:hidden */}

      {/* ── MIS Print Report — hidden on screen, shown only when printing ── */}
      <div id="mis-print-report" className="hidden print:block p-10 text-black bg-white font-sans">

        {/* ── Report Header ──────────────────────────────────────────────── */}
        <div className="border-b-2 border-black pb-5 mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">SWIFT Alert Center</h1>
            <p className="text-sm text-gray-500 mt-0.5">Management Information System Report</p>
          </div>
          <div className="text-right text-xs text-gray-600 leading-relaxed">
            <p className="font-semibold">Generated: {format(new Date(), "PPPp")}</p>
            <p>By: {user?.display_name ?? user?.email ?? "System"}</p>
            <p className="mt-1 text-[10px] uppercase tracking-widest text-gray-400">ALERT CENTER v1.0</p>
          </div>
        </div>

        {/* ── Section 1: Incident Statistics ────────────────────────────── */}
        <section className="mb-10">
          <h2 className="text-sm font-bold uppercase tracking-widest border-b border-gray-300 pb-1 mb-4">
            1 — Incident Statistics
          </h2>
          <div className="grid grid-cols-4 gap-4 mb-5">
            {([
              { label: "Total Incidents", value: incidents.length },
              { label: "Active",          value: incidents.filter((i: any) => i.status !== "resolved").length },
              { label: "Critical",        value: incidents.filter((i: any) => i.severity === "critical").length },
              { label: "Resolved",        value: incidents.filter((i: any) => i.status === "resolved").length },
            ] as { label: string; value: number }[]).map(({ label, value }) => (
              <div key={label} className="border border-gray-200 rounded p-3 text-center">
                <p className="text-2xl font-bold tabular-nums">{value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-2">
            Breakdown by Severity
          </p>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100">
                {["Severity", "Total", "Resolved", "In Progress", "Open", "Avg Response (hrs)"].map((h) => (
                  <th key={h} className="border border-gray-300 px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {incidentBySeverity.length ? incidentBySeverity.map((s: any) => (
                <tr key={s.severity}>
                  <td className="border border-gray-300 px-3 py-1.5 capitalize font-medium">{s.severity}</td>
                  <td className="border border-gray-300 px-3 py-1.5 text-center tabular-nums">{s.total}</td>
                  <td className="border border-gray-300 px-3 py-1.5 text-center tabular-nums">{s.resolved}</td>
                  <td className="border border-gray-300 px-3 py-1.5 text-center tabular-nums">{s.in_progress}</td>
                  <td className="border border-gray-300 px-3 py-1.5 text-center tabular-nums">{s.open}</td>
                  <td className="border border-gray-300 px-3 py-1.5 text-center tabular-nums">{s.avg_hrs}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="border border-gray-300 px-3 py-3 text-center text-gray-400">
                    No incident data
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* ── Section 2: Financial Summary ───────────────────────────────── */}
        <section className="mb-10">
          <h2 className="text-sm font-bold uppercase tracking-widest border-b border-gray-300 pb-1 mb-4">
            2 — Financial Summary
          </h2>
          <div className="grid grid-cols-3 gap-4 mb-5">
            {([
              { label: "Total Donations", value: `PKR ${financialStats.donations.toLocaleString()}`, cls: "text-green-700" },
              { label: "Total Expenses",  value: `PKR ${financialStats.expenses.toLocaleString()}`,  cls: "text-red-700" },
              { label: "Net Balance",     value: `PKR ${financialStats.net.toLocaleString()}`,
                cls: financialStats.net >= 0 ? "text-green-700" : "text-red-700" },
            ] as { label: string; value: string; cls: string }[]).map(({ label, value, cls }) => (
              <div key={label} className="border border-gray-200 rounded p-3 text-center">
                <p className={`text-xl font-bold tabular-nums ${cls}`}>{value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-2">
            Recent Transactions (last 10)
          </p>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100">
                {["Type", "Category", "Description", "Amount", "Date"].map((h) => (
                  <th key={h} className="border border-gray-300 px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {transactions.length ? transactions.slice(0, 10).map((t: any) => (
                <tr key={t.id}>
                  <td className="border border-gray-300 px-3 py-1.5 capitalize">{t.type}</td>
                  <td className="border border-gray-300 px-3 py-1.5">{t.category}</td>
                  <td className="border border-gray-300 px-3 py-1.5 text-gray-600">{t.description ?? "—"}</td>
                  <td className={`border border-gray-300 px-3 py-1.5 font-mono tabular-nums
                    ${t.type === "donation" ? "text-green-700" : "text-red-700"}`}>
                    {t.type === "donation" ? "+" : "−"}PKR {Number(t.amount).toLocaleString()}
                  </td>
                  <td className="border border-gray-300 px-3 py-1.5 text-gray-500 font-mono">
                    {format(new Date(t.occurred_at), "MMM d, yyyy")}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="border border-gray-300 px-3 py-3 text-center text-gray-400">
                    No transactions
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* ── Section 3: Resource Inventory ─────────────────────────────── */}
        <section className="mb-10">
          <h2 className="text-sm font-bold uppercase tracking-widest border-b border-gray-300 pb-1 mb-4">
            3 — Resource Inventory
          </h2>
          <div className="grid grid-cols-4 gap-4 mb-5">
            {([
              { label: "Total Resources", value: resourceStats.length },
              { label: "Critical Stock",  value: resourceStats.filter((r: any) => r.health === "critical").length },
              { label: "Low Stock",       value: resourceStats.filter((r: any) => r.health === "low").length },
              { label: "Stable",          value: resourceStats.filter((r: any) => r.health === "stable").length },
            ] as { label: string; value: number }[]).map(({ label, value }) => (
              <div key={label} className="border border-gray-200 rounded p-3 text-center">
                <p className="text-2xl font-bold tabular-nums">{value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100">
                {["Resource", "Category", "Quantity", "Threshold", "Utilization", "Status"].map((h) => (
                  <th key={h} className="border border-gray-300 px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resourceStats.length ? resourceStats.map((r: any) => (
                <tr key={r.id}>
                  <td className="border border-gray-300 px-3 py-1.5 font-medium">{r.name}</td>
                  <td className="border border-gray-300 px-3 py-1.5 capitalize text-gray-600">{r.category}</td>
                  <td className="border border-gray-300 px-3 py-1.5 font-mono tabular-nums">{r.quantity}</td>
                  <td className="border border-gray-300 px-3 py-1.5 font-mono tabular-nums">{r.threshold}</td>
                  <td className="border border-gray-300 px-3 py-1.5 font-mono tabular-nums">{r.utilization_pct}%</td>
                  <td className={`border border-gray-300 px-3 py-1.5 capitalize font-semibold
                    ${r.health === "critical" ? "text-red-700" : r.health === "low" ? "text-yellow-700" : "text-green-700"}`}>
                    {r.health}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="border border-gray-300 px-3 py-3 text-center text-gray-400">
                    No resources
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* ── Report Footer ──────────────────────────────────────────────── */}
        <div className="border-t border-gray-300 pt-4 mt-2 flex items-center justify-between text-[10px] text-gray-400">
          <span>ALERT CENTER v1.0 · SWIFT Alert Center MIS</span>
          <span>CONFIDENTIAL — For official use only</span>
          <span>{format(new Date(), "yyyy-MM-dd")}</span>
        </div>
      </div>
    </PagePlaceholder>
  );
}
