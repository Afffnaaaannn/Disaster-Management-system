"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { StatCard } from "@/components/dashboard/StatCard";

const InteractiveGeoMap = dynamic(() => import("@/components/dashboard/InteractiveGeoMap").then(m => m.InteractiveGeoMap), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-white/[0.03] animate-pulse rounded-xl" />,
});

import { ActivityFeed, FeedEvent } from "@/components/dashboard/ActivityFeed";
import { IncidentDetail } from "@/components/dashboard/IncidentDetail";
import { Siren, Users, Boxes, ClipboardCheck, AlertTriangle, ChevronDown, Map, Wallet, TrendingUp, TrendingDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useApp } from "@/context/AppContext";
import { useLiveTable } from "@/hooks/useLiveData";
import { motion, AnimatePresence } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

const SEVERITY_LABEL: Record<string, string> = {
  critical: "Critical", high: "High", medium: "Medium", low: "Low",
};
const STATUS_LABEL: Record<string, string> = {
  open: "Open", assigned: "Assigned", in_progress: "In Progress", resolved: "Resolved",
};
const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-red-500", high: "bg-orange-500", medium: "bg-yellow-500", low: "bg-green-500",
};
const STATUS_BADGE: Record<string, string> = {
  open:        "bg-red-500/10 text-red-400 border-red-500/25 border",
  assigned:    "bg-blue-500/10 text-blue-400 border-blue-500/25 border",
  in_progress: "bg-amber-500/10 text-amber-400 border-amber-500/25 border",
  resolved:    "bg-emerald-500/10 text-emerald-400 border-emerald-500/25 border",
};

function adaptIncident(row: any) {
  return {
    id: row.code,
    dbId: row.id,
    title: row.title,
    type: row.type,
    severity: row.severity,
    status: row.status,
    lat: row.lat,
    lng: row.lng,
    address: row.address ?? "",
    reportedAt: new Date(row.reported_at),
    description: row.description ?? "",
    resourcesNeeded: [],
  };
}

const CommandCenter = () => {
  const { disasterMode, role, userName } = useApp();
  const { data: incidentRows }   = useLiveTable("incidents",  { orderBy: "reported_at" });
  const { data: teams }          = useLiveTable("teams");
  const { data: resources }      = useLiveTable("resources");
  const { data: approvals }      = useLiveTable("approvals");
  const { data: txRows }         = useLiveTable("transactions");
  const { data: disasterEvents } = useLiveTable("disaster_events");

  const incidents = useMemo(() => incidentRows.map(adaptIncident), [incidentRows]);
  const [selected, setSelected]     = useState<any | null>(null);
  const [open, setOpen]             = useState(false);
  const [feedOpen, setFeedOpen]     = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [feed, setFeed] = useState<FeedEvent[]>([
    { id: "f0", kind: "system", message: "SENTINEL Command online — all units reporting.", ts: new Date() },
  ]);

  const [seenIds, setSeenIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!incidentRows.length) return;
    const newIds = new Set(incidentRows.map((r: any) => r.id));
    incidentRows.forEach((row: any) => {
      if (!seenIds.has(row.id)) {
        const inc = adaptIncident(row);
        setFeed(prev => {
          const evt: FeedEvent = {
            id: `f-${row.id}`, kind: "incident",
            message: `${inc.id} reported: ${inc.title}`, ts: new Date(),
          };
          return [evt, ...prev].slice(0, 40);
        });
        if (inc.severity === "critical") {
          toast.error(`Critical: ${inc.title}`, { description: inc.address });
        }
      }
    });
    setSeenIds(newIds);
  }, [incidentRows]);

  const stats = useMemo(() => {
    const active           = incidents.filter(i => i.status !== "resolved").length;
    const critical         = incidents.filter(i => i.severity === "critical" && i.status !== "resolved").length;
    const availableTeams   = teams.filter((t: any) => t.status === "available").length;
    const lowResources     = resources.filter((r: any) => r.quantity < r.threshold).length;
    const pendingApprovals = approvals.filter((a: any) => a.status === "pending").length;
    return { active, critical, availableTeams, totalTeams: teams.length, lowResources, pendingApprovals };
  }, [incidents, teams, resources, approvals]);

  const handleSelect = (i: any) => { setSelected(i); setOpen(true); };

  // ── Field Officer ──────────────────────────────────────────────────────────
  if (role === "field_officer") {
    const active = [...incidents]
      .filter((i: any) => i.status !== "resolved")
      .sort((a: any, b: any) => {
        const order: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
        return (order[a.severity] ?? 3) - (order[b.severity] ?? 3);
      });
    return (
      <AppLayout alertCount={stats.critical}>
        <div className="p-4 lg:p-6 space-y-4">
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}
            className="flex items-center gap-3 pb-1">
            <div className="h-9 w-9 rounded-xl bg-blue-500/15 border border-blue-500/20 grid place-items-center shrink-0">
              <Map className="h-4.5 w-4.5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Field Tasks — {userName}</h2>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                Active incidents requiring field response
              </p>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Active Incidents" value={active.length} icon={Siren} tone="critical" trend="unresolved" />
            <StatCard label="Critical" value={active.filter((i: any) => i.severity === "critical").length} icon={AlertTriangle} tone="warning" trend="immediate response" />
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10">
              <p className="text-sm font-semibold">Assigned Active Incidents</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                Sorted by severity · tap to inspect
              </p>
            </div>
            <motion.div variants={staggerContainer} initial="initial" animate="animate"
              className="divide-y divide-white/[0.05] max-h-[calc(100vh-260px)] overflow-y-auto">
              {active.map((i: any) => (
                <motion.button key={i.id} variants={staggerItem} onClick={() => handleSelect(i)}
                  className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition-colors">
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", SEVERITY_DOT[i.severity],
                    i.severity === "critical" && "animate-pulse")} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{i.title}</div>
                    <div className="text-xs text-muted-foreground truncate">{i.address}</div>
                  </div>
                  <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0", STATUS_BADGE[i.status] ?? STATUS_BADGE.open)}>
                    {STATUS_LABEL[i.status]}
                  </span>
                  <div className="hidden sm:block text-xs text-muted-foreground font-mono w-28 text-right shrink-0">
                    {formatDistanceToNow(i.reportedAt, { addSuffix: true })}
                  </div>
                </motion.button>
              ))}
              {!active.length && (
                <motion.div variants={staggerItem} className="px-4 py-12 text-center">
                  <Siren className="h-8 w-8 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No active incidents. All clear.</p>
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
        <IncidentDetail incident={selected} open={open} onOpenChange={setOpen} />
      </AppLayout>
    );
  }

  // ── Warehouse Manager ──────────────────────────────────────────────────────
  if (role === "warehouse") {
    const resourceList = [...resources]
      .map((r: any) => ({
        ...r,
        health: r.quantity < r.threshold * 0.5 ? "critical" : r.quantity < r.threshold ? "low" : "stable",
        pct: r.threshold > 0 ? Math.min(100, Math.round((r.quantity / r.threshold) * 100)) : 100,
      }))
      .sort((a: any, b: any) => {
        const order: Record<string, number> = { critical: 0, low: 1, stable: 2 };
        return (order[a.health] ?? 2) - (order[b.health] ?? 2);
      });
    const criticalCount = resourceList.filter((r: any) => r.health === "critical").length;
    const lowCount      = resourceList.filter((r: any) => r.health === "low").length;
    const stableCount   = resourceList.filter((r: any) => r.health === "stable").length;

    const HEALTH_BAR: Record<string, string> = {
      critical: "bg-red-500", low: "bg-amber-500", stable: "bg-emerald-500",
    };
    const HEALTH_BADGE: Record<string, string> = {
      critical: "bg-red-500/15 text-red-400 border-red-500/30 border",
      low:      "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
      stable:   "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
    };

    return (
      <AppLayout>
        <div className="p-4 lg:p-6 space-y-4">
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}
            className="flex items-center gap-3 pb-1">
            <div className="h-9 w-9 rounded-xl bg-blue-500/15 border border-blue-500/20 grid place-items-center shrink-0">
              <Boxes className="h-4 w-4 text-blue-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Inventory — {userName}</h2>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                Stock levels · threshold alerts
              </p>
            </div>
          </motion.div>

          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Critical Stock" value={criticalCount} icon={AlertTriangle} tone="critical" trend="below 50% threshold" />
            <StatCard label="Low Stock"      value={lowCount}      icon={Boxes}         tone="warning"  trend="below threshold" />
            <StatCard label="Stable"         value={stableCount}   icon={Boxes}         tone="success"  trend="above threshold" />
          </div>

          <AnimatePresence>
            {criticalCount > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className={cn(
                  "rounded-xl border border-red-500/30 px-4 py-2.5 flex items-center gap-3 bg-red-500/10",
                  disasterMode && "animate-pulse"
                )}
              >
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                <p className="text-sm">
                  <span className="font-semibold text-red-400">{criticalCount} resource{criticalCount > 1 ? "s" : ""}</span>{" "}
                  <span className="text-muted-foreground">critically low — immediate restock required</span>
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10">
              <p className="text-sm font-semibold">Low Stock Alert List</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                All resources · sorted by urgency
              </p>
            </div>
            <motion.div variants={staggerContainer} initial="initial" animate="animate"
              className="divide-y divide-white/[0.05] max-h-[calc(100vh-320px)] overflow-y-auto">
              {resourceList.map((r: any) => (
                <motion.div key={r.id} variants={staggerItem} className="px-4 py-3 flex items-center gap-4 hover:bg-white/[0.03] transition-colors">
                  <span className={cn(
                    "h-2.5 w-2.5 rounded-full shrink-0",
                    r.health === "critical" ? "bg-red-500 animate-pulse" :
                    r.health === "low"      ? "bg-amber-500" : "bg-emerald-500"
                  )} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-medium truncate">{r.name}</span>
                      <span className="text-xs text-muted-foreground font-mono shrink-0">
                        {r.quantity} / {r.threshold} {r.unit}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <motion.div
                          className={cn("h-full rounded-full", HEALTH_BAR[r.health])}
                          initial={{ width: 0 }}
                          animate={{ width: `${r.pct}%` }}
                          transition={{ duration: 0.7, ease: "easeOut" }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-muted-foreground w-8 text-right shrink-0">{r.pct}%</span>
                    </div>
                  </div>
                  <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0", HEALTH_BADGE[r.health] ?? HEALTH_BADGE.stable)}>
                    {r.health}
                  </span>
                </motion.div>
              ))}
              {!resourceList.length && (
                <motion.div variants={staggerItem} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No resources tracked yet.
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ── Finance Officer ────────────────────────────────────────────────────────
  if (role === "finance") {
    const totalDonations = txRows.filter((t: any) => t.type === "donation").reduce((sum: number, t: any) => sum + Number(t.amount), 0);
    const totalExpenses  = txRows.filter((t: any) => t.type === "expense").reduce((sum: number, t: any) => sum + Number(t.amount), 0);
    const netBalance     = totalDonations - totalExpenses;
    const latest5        = txRows.slice(0, 5);

    return (
      <AppLayout>
        <div className="p-4 lg:p-6 space-y-4">
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}
            className="flex items-center gap-3 pb-1">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/20 grid place-items-center shrink-0">
              <Wallet className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Finance Overview — {userName}</h2>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                Budget · transactions · disaster funding
              </p>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Total Donations"  value={`PKR ${totalDonations.toLocaleString()}`} icon={TrendingUp}   tone="success"                                      trend="cumulative income" />
            <StatCard label="Total Expenses"   value={`PKR ${totalExpenses.toLocaleString()}`}  icon={TrendingDown} tone="warning"                                      trend="cumulative spend" />
            <StatCard label="Net Balance"      value={`PKR ${Math.abs(netBalance).toLocaleString()}`} icon={Wallet}  tone={netBalance >= 0 ? "success" : "critical"}   trend={netBalance >= 0 ? "surplus" : "deficit"} />
            <StatCard label="Disaster Events"  value={disasterEvents.length}                    icon={AlertTriangle} tone="info"                                        trend="active budgets" />
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10">
              <p className="text-sm font-semibold">Latest Transactions</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">Most recent 5 entries</p>
            </div>
            <motion.div variants={staggerContainer} initial="initial" animate="animate" className="divide-y divide-white/[0.05]">
              {latest5.map((t: any) => (
                <motion.div key={t.id} variants={staggerItem} className="px-4 py-3 flex items-center gap-4 hover:bg-white/[0.03] transition-colors">
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", t.type === "donation" ? "bg-emerald-500" : "bg-red-500")} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{t.description || t.category}</div>
                    <div className="text-xs text-muted-foreground">{t.category}</div>
                  </div>
                  <span className={cn("text-sm font-mono font-semibold shrink-0", t.type === "donation" ? "text-emerald-400" : "text-red-400")}>
                    {t.type === "donation" ? "+" : "−"}PKR {Number(t.amount).toLocaleString()}
                  </span>
                  <div className="hidden sm:block text-xs text-muted-foreground font-mono w-28 text-right shrink-0">
                    {formatDistanceToNow(new Date(t.occurred_at), { addSuffix: true })}
                  </div>
                </motion.div>
              ))}
              {!latest5.length && (
                <motion.div variants={staggerItem} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No transactions recorded yet.
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ── Admin / Operator: full command-center view ─────────────────────────────
  return (
    <AppLayout alertCount={stats.critical}>
      <div className="p-4 lg:p-6 space-y-4">
        <AnimatePresence>
          {stats.critical > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
              className={cn(
                "rounded-xl border border-red-500/30 px-4 py-2.5 flex items-center gap-3 bg-red-500/10",
                disasterMode && "animate-pulse"
              )}
            >
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-red-400">{stats.critical} CRITICAL</span>{" "}
                <span className="text-muted-foreground">incident{stats.critical > 1 ? "s" : ""} require immediate response</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Active Incidents"   value={stats.active}           icon={Siren}          tone="critical" trend={`${stats.critical} critical`} />
          <StatCard label="Available Teams"    value={stats.availableTeams}   icon={Users}          tone="success"  trend={`of ${stats.totalTeams} total`} />
          <StatCard label="Resources Low"      value={stats.lowResources}     icon={Boxes}          tone="warning"  trend="below threshold" />
          <StatCard label="Pending Approvals"  value={stats.pendingApprovals} icon={ClipboardCheck} tone="info"     trend="awaiting review" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}
          className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col h-[calc(100vh-260px)] min-h-[520px]"
        >
          <div className="mb-3">
            <div className="text-sm font-semibold">Interactive Incident Map</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">Explore from world to city sectors • {incidents.length} incident(s) tracked</div>
          </div>
          <div className="flex-1 min-h-0">
            <InteractiveGeoMap incidents={incidents} onSelectIncident={handleSelect} />
          </div>
        </motion.div>

        {/* Live Activity */}
        <Collapsible open={feedOpen} onOpenChange={setFeedOpen} className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <CollapsibleTrigger className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.03] transition-colors">
            <div className="flex items-center gap-3 text-left">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <div>
                <div className="text-sm font-semibold">Live Activity</div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                  Real-time feed · {feed.length} events
                </div>
              </div>
            </div>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform duration-200", feedOpen && "rotate-180")} />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="border-t border-white/[0.06] max-h-96 overflow-y-auto">
              <ActivityFeed events={feed} />
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Recent Incidents */}
        <Collapsible open={recentOpen} onOpenChange={setRecentOpen} className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <CollapsibleTrigger className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.03] transition-colors">
            <div className="text-left">
              <div className="text-sm font-semibold">Recent Incidents</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                {incidents.length} total · click row to inspect
              </div>
            </div>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform duration-200", recentOpen && "rotate-180")} />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <motion.div variants={staggerContainer} initial="initial" animate="animate"
              className="border-t border-white/[0.06] divide-y divide-white/[0.05] max-h-96 overflow-y-auto">
              {incidents.slice(0, 10).map((i: any) => (
                <motion.button key={i.id} variants={staggerItem} onClick={() => handleSelect(i)}
                  className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition-colors">
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", SEVERITY_DOT[i.severity],
                    i.severity === "critical" && i.status !== "resolved" && "animate-pulse")} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{i.title}</div>
                    <div className="text-xs text-muted-foreground truncate">{i.address}</div>
                  </div>
                  <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0 hidden sm:inline-block", STATUS_BADGE[i.status] ?? STATUS_BADGE.open)}>
                    {STATUS_LABEL[i.status]}
                  </span>
                  <div className="hidden sm:block text-xs text-muted-foreground font-mono w-28 text-right shrink-0">
                    {formatDistanceToNow(i.reportedAt, { addSuffix: true })}
                  </div>
                </motion.button>
              ))}
              {incidents.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">No incidents yet.</div>
              )}
            </motion.div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <IncidentDetail incident={selected} open={open} onOpenChange={setOpen} />
    </AppLayout>
  );
};

export default CommandCenter;
