"use client";

import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Boxes, Droplet, Utensils, Heart, Tent, Wrench, AlertTriangle, Plus, Loader2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useLiveTable } from "@/hooks/useLiveData";
import { api } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { useState } from "react";

const ICONS: Record<string, any> = {
  water: Droplet,
  food: Utensils,
  medical: Heart,
  shelter: Tent,
  equipment: Wrench,
};

const WAREHOUSES = ["Main Warehouse", "North Storage", "South Storage", "Emergency Supply", "Distribution Hub"];

function statusOf(r: any) {
  const ratio = r.quantity / Math.max(r.threshold, 1);
  if (ratio < 0.5) return { label: "Critical", tone: "critical" as const };
  if (ratio < 1)   return { label: "Low",      tone: "warning"  as const };
  return               { label: "Stable",    tone: "success"  as const };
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
    <PagePlaceholder title="Resources" subtitle="Warehouse inventory & allocations" icon={Boxes}>
      <Tabs defaultValue="inventory" className="w-full">
        <TabsList>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="allocations">
            Allocations {allocations?.length ? `(${allocations.length})` : ""}
          </TabsTrigger>
        </TabsList>

        {/* Inventory Tab */}
        <TabsContent value="inventory" className="mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {resources.map((r: any) => {
              const s = statusOf(r);
              const Icon = ICONS[r.category] ?? Boxes;
              const pct = Math.min(100, Math.round((r.quantity / Math.max(r.threshold * 1.5, 1)) * 100));
              return (
                <div key={r.id} className={cn(
                  "panel p-4 ring-1",
                  s.tone === "critical" && "ring-red-400/50",
                  s.tone === "warning"  && "ring-yellow-400/40",
                  s.tone === "success"  && "ring-border",
                )}>
                  <div className="flex items-start justify-between mb-3">
                    <div className={cn(
                      "h-9 w-9 rounded-md grid place-items-center bg-panel-elevated",
                      s.tone === "critical" && "text-red-500",
                      s.tone === "warning"  && "text-yellow-500",
                      s.tone === "success"  && "text-green-500",
                    )}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className={cn(
                      "text-[10px] uppercase tracking-widest font-mono px-1.5 py-0.5 rounded",
                      s.tone === "critical" && "bg-red-100 text-red-700",
                      s.tone === "warning"  && "bg-yellow-100 text-yellow-700",
                      s.tone === "success"  && "bg-green-100 text-green-700",
                    )}>
                      {s.tone === "critical" && <AlertTriangle className="inline h-3 w-3 mr-0.5 -mt-0.5" />}
                      {s.label}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground capitalize">{r.category}</div>
                  <div className="text-base font-semibold mt-0.5">{r.name}</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums">
                    {r.quantity.toLocaleString()}
                    <span className="text-xs font-normal text-muted-foreground ml-1">{r.unit}</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className={cn(
                      "h-full transition-all",
                      s.tone === "critical" && "bg-red-500",
                      s.tone === "warning"  && "bg-yellow-500",
                      s.tone === "success"  && "bg-green-500",
                    )} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono mt-1">
                    Threshold {r.threshold.toLocaleString()}
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="outline" className="flex-1" disabled={busyId === r.id} onClick={() => requestRestock(r)}>
                      {busyId === r.id ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Plus className="h-3.5 w-3.5 mr-1.5" />}
                      Restock
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { setSelectedResource(r); setShowAllocationDialog(true); }}>
                      <Truck className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {canManage && (
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <Button size="sm" variant="ghost" className="text-xs" disabled={busyId === r.id} onClick={() => adjust(r, -10)}>−10</Button>
                      <Button size="sm" variant="ghost" className="text-xs" disabled={busyId === r.id} onClick={() => adjust(r, 10)}>+10</Button>
                    </div>
                  )}
                </div>
              );
            })}
            {resources.length === 0 && <p className="text-sm text-muted-foreground col-span-4 py-6 text-center">No resources yet.</p>}
          </div>
        </TabsContent>

        {/* Allocations Tab */}
        <TabsContent value="allocations" className="mt-6">
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3">
              {["pending", "approved", "dispatched", "rejected"].map((status) => (
                <Card key={status} className="p-3">
                  <div className="text-xs text-muted-foreground capitalize">{status}</div>
                  <div className="text-2xl font-bold mt-1">{allocationsByStatus[status] || 0}</div>
                </Card>
              ))}
            </div>
            <Card>
              <div className="border-b px-4 py-3 text-sm font-semibold">Resource Allocations</div>
              {allocations && allocations.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b bg-muted">
                      <tr>
                        <th className="px-4 py-2 text-left">Resource</th>
                        <th className="px-4 py-2 text-left">Incident</th>
                        <th className="px-4 py-2 text-right">Quantity</th>
                        <th className="px-4 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocations.map((alloc: any) => {
                        const res = resources?.find((r: any) => r.id === alloc.resource_id);
                        const statusColor: any = {
                          pending:    "bg-yellow-100 text-yellow-800",
                          approved:   "bg-green-100 text-green-800",
                          dispatched: "bg-blue-100 text-blue-800",
                          rejected:   "bg-red-100 text-red-800",
                        };
                        return (
                          <tr key={alloc.id} className="border-b hover:bg-muted/50">
                            <td className="px-4 py-2">{res?.name || "Unknown"}</td>
                            <td className="px-4 py-2">{getIncidentTitle(alloc.incident_id)}</td>
                            <td className="px-4 py-2 text-right font-mono">{alloc.quantity}</td>
                            <td className="px-4 py-2">
                              <Badge className={statusColor[alloc.status] || "bg-gray-100"}>{alloc.status}</Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">No allocations yet.</div>
              )}
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Allocate Resource Dialog */}
      <Dialog open={showAllocationDialog} onOpenChange={setShowAllocationDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Allocate {selectedResource?.name}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-muted rounded border border-border">
              <div className="text-xs text-muted-foreground">Available Inventory</div>
              <div className="text-lg font-semibold mt-1">{selectedResource?.quantity?.toLocaleString()} {selectedResource?.unit}</div>
            </div>
            <div>
              <Label className="text-sm font-semibold">Incident <span className="text-red-500">*</span></Label>
              <Select value={allocationForm.incident_id} onValueChange={(val) => setAllocationForm({ ...allocationForm, incident_id: val })}>
                <SelectTrigger className="mt-2"><SelectValue placeholder="Select incident" /></SelectTrigger>
                <SelectContent>
                  {incidents?.map((i: any) => (
                    <SelectItem key={i.id} value={i.id}>{i.code} - {i.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-semibold">Quantity <span className="text-red-500">*</span></Label>
              <Input type="number" min="1" max={selectedResource?.quantity} placeholder="Enter quantity"
                value={allocationForm.quantity} onChange={(e) => setAllocationForm({ ...allocationForm, quantity: e.target.value })} className="mt-2" />
              <p className="text-xs text-muted-foreground mt-1">Max: {selectedResource?.quantity?.toLocaleString()} {selectedResource?.unit}</p>
            </div>
            <div>
              <Label className="text-sm font-semibold">Warehouse</Label>
              <Select value={allocationForm.warehouse} onValueChange={(val) => setAllocationForm({ ...allocationForm, warehouse: val })}>
                <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WAREHOUSES.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-semibold">Notes</Label>
              <Textarea placeholder="Add allocation notes..." value={allocationForm.notes}
                onChange={(e) => setAllocationForm({ ...allocationForm, notes: e.target.value })} className="mt-2 min-h-16" />
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleAllocateResource} disabled={!allocationForm.incident_id || !allocationForm.quantity} className="flex-1">
                Allocate Resource
              </Button>
              <Button onClick={() => { setShowAllocationDialog(false); setAllocationForm({ incident_id: "", quantity: "", warehouse: "Main Warehouse", notes: "" }); }}
                variant="outline" className="flex-1">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PagePlaceholder>
  );
};

export default Resources;
