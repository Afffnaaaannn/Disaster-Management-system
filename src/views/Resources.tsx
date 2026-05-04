"use client";

import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import {
  Boxes, Droplet, Utensils, Heart, Tent, Wrench,
  AlertTriangle, Plus, Loader2, Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useLiveTable } from "@/hooks/useLiveData";
import { api } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

const ICONS: Record<string, any> = {
  water: Droplet, food: Utensils, medical: Heart, shelter: Tent, equipment: Wrench,
};
const WAREHOUSES = ["Main Warehouse", "North Storage", "South Storage", "Emergency Supply", "Distribution Hub"];

const HEALTH_STYLES = {
  critical: {
    dot:      "bg-red-500 shadow-lg shadow-red-500/50 animate-pulse",
    bar:      "bg-red-500",
    badge:    "bg-red-500/15 text-red-400 border-red-500/30 border",
    ring:     "ring-red-500/30",
    iconBg:   "bg-red-500/10 text-red-400",
    iconText: "text-red-400",
  },
  low: {
    dot:      "bg-amber-500",
    bar:      "bg-amber-500",
    badge:    "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
    ring:     "ring-amber-500/20",
    iconBg:   "bg-amber-500/10 text-amber-400",
    iconText: "text-amber-400",
  },
  stable: {
    dot:      "bg-emerald-500",
    bar:      "bg-emerald-500",
    badge:    "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
    ring:     "ring-emerald-500/15",
    iconBg:   "bg-emerald-500/10 text-emerald-400",
    iconText: "text-emerald-400",
  },
};

const ALLOC_STATUS_STYLES: Record<string, string> = {
  pending:    "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
  approved:   "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
  dispatched: "bg-blue-500/15 text-blue-400 border-blue-500/30 border",
  rejected:   "bg-red-500/15 text-red-400 border-red-500/30 border",
  executed:   "bg-purple-500/15 text-purple-400 border-purple-500/30 border",
};

function statusOf(r: any) {
  const ratio = r.quantity / Math.max(r.threshold, 1);
  if (ratio < 0.5) return "critical" as const;
  if (ratio < 1)   return "low"      as const;
  return               "stable"   as const;
}

function AnimatedBar({ pct, health }: { pct: number; health: "critical" | "low" | "stable" }) {
  return (
    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
      <motion.div
        className={cn("h-full rounded-full", HEALTH_STYLES[health].bar)}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 }}
      />
    </div>
  );
}

const Resources = () => {
  const { user, role } = useApp();
  const { data: resources,   refetch: refetchResources   } = useLiveTable("resources",            { orderBy: "name", ascending: true });
  const { data: allocations, refetch: refetchAllocations } = useLiveTable("resource_allocations", { orderBy: "created_at" });
  const { data: incidents } = useLiveTable("incidents", { orderBy: "created_at" });

  const [busyId, setBusyId] = useState<string | null>(null);
  const [showAllocationDialog, setShowAllocationDialog] = useState(false);
  const [selectedResource, setSelectedResource] = useState<any | null>(null);
  const [allocationForm, setAllocationForm] = useState({
    incident_id: "", quantity: "", warehouse: "Main Warehouse", notes: "",
  });

  const canManage = role === "admin" || role === "warehouse";

  const requestRestock = async (r: any) => {
    setBusyId(r.id);
    try {
      await api.resources.createRequest({
        resource_id: r.id,
        quantity: Math.max(r.threshold - r.quantity, 50),
        notes: `Auto restock for ${r.name}`,
      });
      toast.success("Restock requested", { description: r.name });
      refetchResources();
    } catch (err: any) {
      toast.error("Request failed", { description: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const adjust = async (r: any, delta: number) => {
    setBusyId(r.id);
    try {
      await api.resources.update(r.id, { quantity: Math.max(0, r.quantity + delta) });
      refetchResources();
    } catch (err: any) {
      toast.error("Update failed", { description: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleAllocateResource = async () => {
    if (!selectedResource || !allocationForm.incident_id || !allocationForm.quantity) {
      toast.error("Please fill in all fields");
      return;
    }
    const qty = parseInt(allocationForm.quantity);
    if (qty > selectedResource.quantity) {
      toast.error("Insufficient inventory");
      return;
    }
    try {
      await api.resources.createRequest({
        resource_id: selectedResource.id,
        incident_id: allocationForm.incident_id,
        quantity: qty,
        notes: allocationForm.notes || `Allocated from ${allocationForm.warehouse}`,
      });
      toast.success(`${selectedResource.name} allocated successfully`);
      setShowAllocationDialog(false);
      setSelectedResource(null);
      setAllocationForm({ incident_id: "", quantity: "", warehouse: "Main Warehouse", notes: "" });
      refetchAllocations();
    } catch (err: any) {
      toast.error("Allocation failed", { description: err.message });
    }
  };

  const getIncidentTitle = (id: string) => incidents?.find((i: any) => i.id === id)?.code || "Unknown";

  const allocationsByStatus = allocations?.reduce((acc: any, alloc: any) => {
    acc[alloc.status] = (acc[alloc.status] || 0) + 1;
    return acc;
  }, {}) || {};

  return (
    <PagePlaceholder title="Resources" subtitle="Warehouse inventory & allocations" icon={Boxes} accentColor="text-blue-400">
      <Tabs defaultValue="inventory" className="w-full">
        <TabsList className="bg-white/[0.04] border border-white/10">
          <TabsTrigger value="inventory" className="!text-white data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-400">
            Inventory
          </TabsTrigger>
          <TabsTrigger value="allocations" className="!text-white data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-400">
            Allocations {allocations?.length ? `(${allocations.length})` : ""}
          </TabsTrigger>
        </TabsList>

        {/* Inventory Tab */}
        <TabsContent value="inventory" className="mt-5">
          <motion.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {resources.map((r: any) => {
              const health = statusOf(r);
              const s      = HEALTH_STYLES[health];
              const Icon   = ICONS[r.category] ?? Boxes;
              const pct    = Math.min(100, Math.round((r.quantity / Math.max(r.threshold * 1.5, 1)) * 100));

              return (
                <motion.div
                  key={r.id}
                  variants={staggerItem}
                  whileHover={{ y: -2, boxShadow: "0 12px 32px rgba(0,0,0,0.35)" }}
                  className={cn(
                    "rounded-xl border border-white/10 bg-white/[0.03] p-4 ring-1 transition-shadow",
                    s.ring,
                  )}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className={cn("h-9 w-9 rounded-lg grid place-items-center", s.iconBg)}>
                      <Icon className={cn("h-4 w-4", s.iconText)} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
                      <span className={cn("text-[10px] uppercase tracking-wide font-semibold px-2 py-0.5 rounded-full", s.badge)}>
                        {health === "critical" && <AlertTriangle className="inline h-2.5 w-2.5 mr-0.5 -mt-px" />}
                        {health}
                      </span>
                    </div>
                  </div>

                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                    {r.category}
                  </div>
                  <div className="text-sm font-semibold mt-0.5 truncate">{r.name}</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight">
                    {r.quantity.toLocaleString()}
                    <span className="text-xs font-normal text-muted-foreground ml-1">{r.unit}</span>
                  </div>

                  <div className="mt-3 space-y-1">
                    <AnimatedBar pct={pct} health={health} />
                    <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                      <span>Threshold {r.threshold.toLocaleString()}</span>
                      <span>{pct}%</span>
                    </div>
                  </div>

                  <div className="flex gap-2 mt-3">
                    <motion.div className="flex-1" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full border-white/10 bg-white/[0.03] text-xs h-8"
                        disabled={busyId === r.id}
                        onClick={() => requestRestock(r)}
                      >
                        {busyId === r.id
                          ? <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                          : <Plus className="h-3 w-3 mr-1.5" />}
                        Restock
                      </Button>
                    </motion.div>
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-white/10 bg-white/[0.03] h-8 w-8 p-0"
                        onClick={() => { setSelectedResource(r); setShowAllocationDialog(true); }}
                      >
                        <Truck className="h-3.5 w-3.5" />
                      </Button>
                    </motion.div>
                  </div>

                  {canManage && (
                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                      <Button
                        size="sm" variant="ghost"
                        className="text-xs h-7 text-muted-foreground hover:text-red-400"
                        disabled={busyId === r.id}
                        onClick={() => adjust(r, -10)}
                      >
                        −10
                      </Button>
                      <Button
                        size="sm" variant="ghost"
                        className="text-xs h-7 text-muted-foreground hover:text-emerald-400"
                        disabled={busyId === r.id}
                        onClick={() => adjust(r, 10)}
                      >
                        +10
                      </Button>
                    </div>
                  )}
                </motion.div>
              );
            })}

            {resources.length === 0 && (
              <motion.div
                variants={staggerItem}
                className="col-span-4 rounded-xl border border-white/10 bg-white/[0.02] py-16 text-center"
              >
                <Boxes className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No resources tracked yet.</p>
              </motion.div>
            )}
          </motion.div>
        </TabsContent>

        {/* Allocations Tab */}
        <TabsContent value="allocations" className="mt-5">
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3">
              {(["pending", "approved", "dispatched", "rejected"] as const).map((status, i) => (
                <motion.div
                  key={status}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <div className={cn("text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded-full inline-block mb-1", ALLOC_STATUS_STYLES[status])}>
                    {status}
                  </div>
                  <div className="text-2xl font-bold tabular-nums">{allocationsByStatus[status] || 0}</div>
                </motion.div>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 text-sm font-semibold">Resource Allocations</div>
              {allocations && allocations.length > 0 ? (
                <motion.div
                  variants={staggerContainer}
                  initial="initial"
                  animate="animate"
                  className="divide-y divide-white/[0.05]"
                >
                  {allocations.map((alloc: any) => {
                    const res = resources?.find((r: any) => r.id === alloc.resource_id);
                    return (
                      <motion.div
                        key={alloc.id}
                        variants={staggerItem}
                        className="px-4 py-3 flex items-center gap-4 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="min-w-0 flex-1 text-sm font-medium">{res?.name ?? "Unknown"}</div>
                        <div className="text-xs text-muted-foreground font-mono">{getIncidentTitle(alloc.incident_id)}</div>
                        <div className="text-sm font-mono tabular-nums w-12 text-right">{alloc.quantity}</div>
                        <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0", ALLOC_STATUS_STYLES[alloc.status])}>
                          {alloc.status}
                        </span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              ) : (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">No allocations yet.</div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Allocate Resource Dialog */}
      <Dialog open={showAllocationDialog} onOpenChange={setShowAllocationDialog}>
        <DialogContent className="max-w-md bg-[hsl(var(--panel))] border-white/10">
          <DialogHeader>
            <DialogTitle>Allocate — {selectedResource?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
              <div className="text-xs text-muted-foreground">Available Inventory</div>
              <div className="text-xl font-bold mt-1 tabular-nums">
                {selectedResource?.quantity?.toLocaleString()}
                <span className="text-sm font-normal text-muted-foreground ml-1">{selectedResource?.unit}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Incident <span className="text-red-400">*</span></Label>
              <Select value={allocationForm.incident_id} onValueChange={(val) => setAllocationForm({ ...allocationForm, incident_id: val })}>
                <SelectTrigger className="bg-white/[0.04] border-white/10 text-white">
                  <SelectValue placeholder="Select incident" />
                </SelectTrigger>
                <SelectContent className="text-white">
                  {incidents?.map((i: any) => (
                    <SelectItem key={i.id} value={i.id} className="text-white">{i.code} — {i.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Quantity <span className="text-red-400">*</span></Label>
              <Input
                type="number" min="1" max={selectedResource?.quantity}
                placeholder="Enter quantity"
                className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500"
                value={allocationForm.quantity}
                onChange={(e) => setAllocationForm({ ...allocationForm, quantity: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Max: {selectedResource?.quantity?.toLocaleString()} {selectedResource?.unit}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Warehouse</Label>
              <Select value={allocationForm.warehouse} onValueChange={(val) => setAllocationForm({ ...allocationForm, warehouse: val })}>
                <SelectTrigger className="bg-white/[0.04] border-white/10 text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="text-white">
                  {WAREHOUSES.map((w) => <SelectItem key={w} value={w} className="text-white">{w}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Notes</Label>
              <Textarea
                placeholder="Add allocation notes…"
                className="bg-white/[0.04] border-white/10 resize-none min-h-16 text-black placeholder:text-gray-500"
                value={allocationForm.notes}
                onChange={(e) => setAllocationForm({ ...allocationForm, notes: e.target.value })}
              />
            </div>
            <div className="flex gap-2 pt-1">
              <motion.div className="flex-1" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                <Button
                  onClick={handleAllocateResource}
                  disabled={!allocationForm.incident_id || !allocationForm.quantity}
                  className="w-full bg-blue-600 hover:bg-blue-500"
                >
                  Allocate Resource
                </Button>
              </motion.div>
              <Button
                onClick={() => { setShowAllocationDialog(false); setAllocationForm({ incident_id: "", quantity: "", warehouse: "Main Warehouse", notes: "" }); }}
                variant="outline" className="border-white/10"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PagePlaceholder>
  );
};

export default Resources;
