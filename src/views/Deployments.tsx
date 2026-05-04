"use client";

import { useState } from "react";
import { Plus, CheckCircle, XCircle, AlertCircle, ChevronRight } from "lucide-react";
import { api } from "@/lib/api-client";
import { useLiveTable } from "@/hooks/useLiveData";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { formatDistanceToNow } from "date-fns";

const PRIORITY_STYLES: Record<string, string> = {
  low:      "bg-slate-500/15 text-slate-400 border-slate-500/25 border",
  normal:   "bg-blue-500/15 text-blue-400 border-blue-500/25 border",
  high:     "bg-orange-500/15 text-orange-400 border-orange-500/25 border",
  critical: "bg-red-500/15 text-red-400 border-red-500/25 border",
};

const STATUS_STYLES: Record<string, string> = {
  pending:  "bg-amber-500/15 text-amber-400 border-amber-500/25 border",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25 border",
  rejected: "bg-red-500/15 text-red-400 border-red-500/25 border",
  executed: "bg-purple-500/15 text-purple-400 border-purple-500/25 border",
};

const WORKFLOW_STEPS = ["pending", "approved", "executed"];

function StatusStepper({ status }: { status: string }) {
  const rejected = status === "rejected";
  const currentIdx = rejected ? 0 : WORKFLOW_STEPS.indexOf(status);

  return (
    <div className="flex items-center gap-1.5 mt-2 mb-1">
      {WORKFLOW_STEPS.map((step, i) => {
        const done    = !rejected && currentIdx > i;
        const active  = !rejected && currentIdx === i;
        const future  = !done && !active;

        return (
          <div key={step} className="flex items-center gap-1.5 flex-1 min-w-0">
            {i > 0 && (
              <div className={cn(
                "flex-1 h-px rounded-full transition-colors",
                done ? "bg-purple-500/60" : "bg-white/10",
              )} />
            )}
            <div className="flex flex-col items-center gap-0.5 shrink-0">
              <div className={cn(
                "h-5 w-5 rounded-full grid place-items-center text-[9px] font-bold transition-all",
                active  && "bg-purple-500 text-white ring-2 ring-purple-500/30",
                done    && "bg-purple-500/20 text-purple-400",
                future  && "bg-white/5 text-muted-foreground",
                rejected && i === 0 && "bg-red-500/20 text-red-400",
              )}>
                {done ? "✓" : rejected && i === 0 ? "✗" : i + 1}
              </div>
              <span className={cn(
                "text-[9px] uppercase tracking-wide font-mono",
                active  ? "text-purple-400" : "text-muted-foreground/60",
              )}>
                {step}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Deployments() {
  const { role } = useApp();
  const { data: deployments, refetch: refetchDeployments } = useLiveTable("deployment_requests", { orderBy: "created_at" });
  const { data: teams, refetch: refetchTeams } = useLiveTable("teams", { orderBy: "name" });
  const { data: incidents } = useLiveTable("incidents", { orderBy: "created_at" });

  const [showDialog, setShowDialog] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [formData, setFormData] = useState({ team_id: "", incident_id: "", priority: "normal", deployment_notes: "" });
  const [rejectionReason, setRejectionReason] = useState("");
  const [busy, setBusy] = useState(false);

  const handleCreateRequest = async () => {
    if (!formData.team_id || !formData.incident_id) {
      toast.error("Please select team and incident");
      return;
    }
    const existing = deployments.find((d: any) => d.team_id === formData.team_id && d.status === "pending");
    if (existing) {
      toast.error("This team already has a pending deployment request");
      return;
    }
    setBusy(true);
    try {
      await api.deployments.create({
        team_id: formData.team_id,
        incident_id: formData.incident_id,
        priority: formData.priority,
        deployment_notes: formData.deployment_notes,
      });
      toast.success("Deployment request created");
      setFormData({ team_id: "", incident_id: "", priority: "normal", deployment_notes: "" });
      setShowDialog(false);
      refetchDeployments();
    } catch (err: any) {
      toast.error("Failed to create deployment request", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await api.deployments.update(id, { status: "approved" });
      toast.success("Deployment approved");
      setSelectedRequest(null);
      refetchDeployments();
      refetchTeams();
    } catch (err: any) {
      toast.error("Failed to approve request", { description: err.message });
    }
  };

  const handleReject = async (id: string) => {
    if (!rejectionReason.trim()) {
      toast.error("Please provide rejection reason");
      return;
    }
    try {
      await api.deployments.update(id, { status: "rejected", rejected_reason: rejectionReason });
      toast.success("Deployment request rejected");
      setRejectionReason("");
      setSelectedRequest(null);
      refetchDeployments();
      refetchTeams();
    } catch (err: any) {
      toast.error("Failed to reject request", { description: err.message });
    }
  };

  const availableTeams = teams.filter((t: any) => t.status === "available");
  const pendingCount   = deployments.filter((d: any) => d.status === "pending").length;

  return (
    <PagePlaceholder
      title="Team Deployments"
      subtitle={`Deployment workflow${pendingCount > 0 ? ` · ${pendingCount} pending review` : ""}`}
      icon={AlertCircle}
      accentColor="text-purple-400"
    >
      <div className="space-y-4">

        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {(["pending", "approved", "rejected", "executed"] as const).map((s) => {
              const count = deployments.filter((d: any) => d.status === s).length;
              return (
                <div key={s} className={cn(
                  "text-[10px] uppercase font-mono px-2.5 py-1 rounded-full",
                  STATUS_STYLES[s],
                )}>
                  {count} {s}
                </div>
              );
            })}
          </div>
          {(role === "admin" || role === "operator") && (
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
              <Button
                size="sm"
                className="bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-500/20"
                onClick={() => setShowDialog(true)}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" /> Request Deployment
              </Button>
            </motion.div>
          )}
        </div>

        {/* Pending alert for admin */}
        <AnimatePresence>
          {pendingCount > 0 && role === "admin" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex items-center gap-3">
                <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-sm text-amber-300">
                  <strong>{pendingCount}</strong> deployment request{pendingCount !== 1 ? "s" : ""} awaiting your approval
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Cards */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="space-y-3"
        >
          {deployments.length > 0 ? (
            deployments.map((req: any) => {
              const team     = teams.find((t: any) => t.id === req.team_id);
              const incident = incidents.find((i: any) => i.id === req.incident_id);
              return (
                <motion.div
                  key={req.id}
                  variants={staggerItem}
                  whileHover={{ y: -1, boxShadow: "0 8px 24px rgba(0,0,0,0.3)" }}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-shadow"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm">{team?.name ?? "Unknown Team"}</div>
                      <div className="text-xs text-muted-foreground font-mono mt-0.5">
                        {incident?.code ?? "—"} · {incident?.title ?? "Unknown incident"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full", PRIORITY_STYLES[req.priority])}>
                        {req.priority}
                      </span>
                      <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full", STATUS_STYLES[req.status])}>
                        {req.status}
                      </span>
                    </div>
                  </div>

                  <StatusStepper status={req.status} />

                  {req.deployment_notes && (
                    <div className="mt-2 text-xs text-muted-foreground bg-white/[0.03] rounded-lg px-3 py-2 border border-white/[0.06]">
                      {req.deployment_notes}
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/[0.06]">
                    <span className="text-xs text-muted-foreground font-mono">
                      {formatDistanceToNow(new Date(req.created_at), { addSuffix: true })}
                    </span>
                    {req.status === "pending" && role === "admin" && (
                      <div className="flex gap-2">
                        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                          <Button
                            size="sm"
                            className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 h-7 px-3 text-xs"
                            onClick={() => { setSelectedRequest(req); setRejectionReason(""); }}
                          >
                            <CheckCircle className="h-3.5 w-3.5 mr-1" /> Approve
                          </Button>
                        </motion.div>
                        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-500/30 text-red-400 hover:bg-red-500/10 h-7 px-3 text-xs"
                            onClick={() => { setSelectedRequest(req); setRejectionReason(""); }}
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                          </Button>
                        </motion.div>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          ) : (
            <motion.div variants={staggerItem} className="rounded-xl border border-white/10 bg-white/[0.02] py-16 text-center">
              <AlertCircle className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No deployment requests yet.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Create one using the button above.</p>
            </motion.div>
          )}
        </motion.div>
      </div>

      {/* Create Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-[hsl(var(--panel))] border-white/10">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ChevronRight className="h-4 w-4 text-purple-400" />
              Request Team Deployment
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <Select value={formData.team_id} onValueChange={(val) => setFormData({ ...formData, team_id: val })}>
              <SelectTrigger className="bg-white/[0.04] border-white/10 text-white">
                <SelectValue placeholder="Select available team" />
              </SelectTrigger>
              <SelectContent className="text-white">
                {availableTeams.map((t: any) => (
                  <SelectItem key={t.id} value={t.id} className="text-white">{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={formData.incident_id} onValueChange={(val) => setFormData({ ...formData, incident_id: val })}>
              <SelectTrigger className="bg-white/[0.04] border-white/10 text-white">
                <SelectValue placeholder="Select incident" />
              </SelectTrigger>
              <SelectContent className="text-white">
                {incidents.map((i: any) => (
                  <SelectItem key={i.id} value={i.id} className="text-white">{i.code} — {i.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={formData.priority} onValueChange={(val) => setFormData({ ...formData, priority: val })}>
              <SelectTrigger className="bg-white/[0.04] border-white/10 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="text-white">
                <SelectItem value="low" className="text-white">Low Priority</SelectItem>
                <SelectItem value="normal" className="text-white">Normal Priority</SelectItem>
                <SelectItem value="high" className="text-white">High Priority</SelectItem>
                <SelectItem value="critical" className="text-white">Critical Priority</SelectItem>
              </SelectContent>
            </Select>
            <Textarea
              placeholder="Deployment notes (optional)…"
              className="bg-white/[0.04] border-white/10 resize-none text-white placeholder:text-gray-500"
              value={formData.deployment_notes}
              onChange={(e) => setFormData({ ...formData, deployment_notes: e.target.value })}
            />
            <div className="flex gap-2 pt-1">
              <motion.div className="flex-1" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                <Button onClick={handleCreateRequest} disabled={busy} className="w-full bg-purple-600 hover:bg-purple-500">
                  {busy ? "Requesting…" : "Submit Request"}
                </Button>
              </motion.div>
              <Button onClick={() => setShowDialog(false)} variant="outline" className="border-white/10">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve / Reject Dialog */}
      {selectedRequest && (
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent className="bg-[hsl(var(--panel))] border-white/10">
            <DialogHeader>
              <DialogTitle>Review Deployment Request</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Team</span>
                  <span className="font-medium">{teams.find((t: any) => t.id === selectedRequest.team_id)?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Incident</span>
                  <span className="font-medium font-mono">
                    {incidents.find((i: any) => i.id === selectedRequest.incident_id)?.code}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Priority</span>
                  <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full", PRIORITY_STYLES[selectedRequest.priority])}>
                    {selectedRequest.priority}
                  </span>
                </div>
              </div>
              {selectedRequest.deployment_notes && (
                <p className="text-sm text-muted-foreground bg-white/[0.03] rounded-lg px-3 py-2 border border-white/[0.06]">
                  {selectedRequest.deployment_notes}
                </p>
              )}
              <Textarea
                placeholder="Rejection reason (required if rejecting)…"
                className="bg-white/[0.04] border-white/10 resize-none text-white placeholder:text-gray-500"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
              <div className="flex gap-2 pt-1">
                <motion.div className="flex-1" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={() => handleApprove(selectedRequest.id)}
                    className="w-full bg-emerald-600 hover:bg-emerald-500"
                  >
                    <CheckCircle className="h-4 w-4 mr-1.5" /> Approve
                  </Button>
                </motion.div>
                <motion.div className="flex-1" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={() => handleReject(selectedRequest.id)}
                    variant="outline"
                    className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10"
                  >
                    <XCircle className="h-4 w-4 mr-1.5" /> Reject
                  </Button>
                </motion.div>
                <Button onClick={() => setSelectedRequest(null)} variant="ghost" className="shrink-0">Close</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </PagePlaceholder>
  );
}
