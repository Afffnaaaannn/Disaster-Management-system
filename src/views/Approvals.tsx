"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ClipboardCheck, Check, X, Clock, MessageSquare, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useLiveTable } from "@/hooks/useLiveData";
import { api } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { toast } from "sonner";
import { useState } from "react";
import { motion } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

const STEPS = ["Request", "Pending", "Review", "Executed"] as const;

const STATUS_BADGE: Record<string, string> = {
  pending:  "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
  rejected: "bg-red-500/15 text-red-400 border-red-500/30 border",
};

const Approvals = () => {
  const { role } = useApp();
  const { data: approvals, refetch } = useLiveTable("approvals", { orderBy: "created_at" });
  const canDecide = role === "admin" || role === "finance" || role === "warehouse";

  const [decisionDialog, setDecisionDialog] = useState<{
    open: boolean; approval: any | null; status: "approved" | "rejected" | null;
  }>({ open: false, approval: null, status: null });
  const [reason, setReason]       = useState("");
  const [submitting, setSubmitting] = useState(false);

  const openDecisionDialog = (approval: any, status: "approved" | "rejected") => {
    setDecisionDialog({ open: true, approval, status });
    setReason("");
  };

  const closeDecisionDialog = () => {
    setDecisionDialog({ open: false, approval: null, status: null });
    setReason("");
  };

  const submitDecision = async () => {
    if (!decisionDialog.approval || !decisionDialog.status) return;
    setSubmitting(true);
    try {
      await api.approvals.update(decisionDialog.approval.id, {
        status: decisionDialog.status,
        reason: reason || null,
        reviewer_comments: reason || null,
      });
      toast.success(
        decisionDialog.status === "approved" ? "Approval granted" : "Request rejected",
        { description: reason ? "Decision recorded with comments" : "Decision recorded" }
      );
      refetch();
      closeDecisionDialog();
    } catch (err: any) {
      toast.error("Failed", { description: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PagePlaceholder title="Approvals" subtitle="Workflow queue" icon={ClipboardCheck} accentColor="text-amber-400">
      <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-3">
        {approvals.map((r: any) => {
          const isApproved = r.status === "approved";
          const isRejected = r.status === "rejected";
          const isPending  = r.status === "pending";
          const step = isPending ? 1 : isApproved ? 2 : 0;

          return (
            <motion.div
              key={r.id}
              variants={staggerItem}
              layout
              className={cn(
                "rounded-xl border bg-white/[0.03] backdrop-blur-sm p-4",
                isPending  && "border-amber-500/20 ring-1 ring-amber-500/10",
                isApproved && "border-emerald-500/20",
                isRejected && "border-red-500/20",
                !isPending && !isApproved && !isRejected && "border-white/10",
              )}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-mono text-muted-foreground/70">{r.id.slice(0, 8).toUpperCase()} · {r.kind}</div>
                  <div className="text-sm font-medium mt-0.5">{r.title}</div>
                  {r.description && <div className="text-xs text-muted-foreground mt-0.5">{r.description}</div>}
                  {r.amount && (
                    <div className="text-xs font-mono font-semibold text-muted-foreground mt-1">
                      PKR {Number(r.amount).toLocaleString()}
                    </div>
                  )}
                  {(r.reason || r.reviewer_comments) && !isPending && (
                    <div className="mt-2 p-2.5 bg-white/[0.03] rounded-lg border border-white/[0.06]">
                      <div className="flex items-start gap-2">
                        <MessageSquare className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-muted-foreground">{r.reason || r.reviewer_comments}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {canDecide && isPending && (
                    <>
                      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white h-8 px-3 shadow-lg shadow-emerald-500/20" onClick={() => openDecisionDialog(r, "approved")}>
                          <Check className="h-3.5 w-3.5 mr-1.5" /> Approve
                        </Button>
                      </motion.div>
                      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Button size="sm" variant="outline" className="border-red-500/40 text-red-400 hover:bg-red-500/10 h-8 px-3" onClick={() => openDecisionDialog(r, "rejected")}>
                          <X className="h-3.5 w-3.5 mr-1.5" /> Reject
                        </Button>
                      </motion.div>
                    </>
                  )}
                  {!isPending && (
                    <span className={cn("text-[10px] uppercase font-semibold px-2.5 py-1 rounded-full", STATUS_BADGE[r.status] ?? STATUS_BADGE.pending)}>
                      {r.status}
                    </span>
                  )}
                </div>
              </div>

              {/* Stepper */}
              <div className="flex items-start gap-0 mt-2">
                {STEPS.map((label, i) => {
                  const done   = isRejected ? i === 0 : i <= step;
                  const active = isRejected ? i === 1 : i === step;
                  const reject = isRejected && i === 2;
                  return (
                    <div key={label} className="flex items-center flex-1">
                      <div className="flex flex-col items-center gap-1">
                        <div className={cn(
                          "h-6 w-6 rounded-full grid place-items-center text-[10px] font-bold border-2 transition-all duration-300",
                          reject                      && "bg-red-500/20 border-red-500 text-red-400",
                          !reject && done && !active  && "bg-emerald-500 border-emerald-500 text-white",
                          !reject && active           && "border-amber-500 bg-amber-500/20 text-amber-400 shadow-sm shadow-amber-500/30",
                          !done && !active && !reject && "border-white/15 text-muted-foreground/40 bg-transparent",
                        )}>
                          {reject       ? <X className="h-3 w-3" /> :
                           done && !active ? <Check className="h-3 w-3" /> :
                           active        ? <Clock className="h-3 w-3" /> : i + 1}
                        </div>
                        <div className={cn(
                          "text-[9px] uppercase tracking-widest font-mono text-center whitespace-nowrap",
                          reject                    ? "text-red-400" :
                          done || active            ? "text-foreground/70" : "text-muted-foreground/40",
                        )}>
                          {reject ? "Rejected" : label}
                        </div>
                      </div>
                      {i < STEPS.length - 1 && (
                        <div className={cn(
                          "flex-1 h-px mx-1.5 mb-5 transition-colors",
                          done && !active ? "bg-emerald-500/60" : "bg-white/[0.06]"
                        )} />
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          );
        })}

        {approvals.length === 0 && (
          <motion.div variants={staggerItem}
            className="rounded-xl border border-white/10 bg-white/[0.02] p-14 text-center">
            <ClipboardCheck className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No approval requests yet.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Requests appear here when submitted by team members.</p>
          </motion.div>
        )}
      </motion.div>

      <Dialog open={decisionDialog.open} onOpenChange={closeDecisionDialog}>
        <DialogContent className="max-w-md bg-background border-white/10">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {decisionDialog.status === "approved"
                ? <><Check className="h-5 w-5 text-emerald-400" /> Approve Request</>
                : <><AlertCircle className="h-5 w-5 text-red-400" /> Reject Request</>}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {decisionDialog.approval?.title}
              {decisionDialog.approval?.amount && (
                <div className="text-sm font-mono mt-1 text-foreground">
                  PKR {Number(decisionDialog.approval.amount).toLocaleString()}
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="decision-reason" className="text-xs text-muted-foreground">
                Comments {decisionDialog.status === "rejected" && <span className="text-red-400">*</span>}
              </Label>
              <Textarea
                id="decision-reason"
                placeholder={decisionDialog.status === "rejected"
                  ? "Explain why this request is being rejected..."
                  : "Optional: Add any comments..."}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 min-h-20 bg-white/[0.04] border-white/10 resize-none"
              />
            </div>
            {decisionDialog.status === "rejected" && !reason && (
              <div className="flex gap-2 p-3 bg-red-500/10 rounded-lg border border-red-500/20">
                <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-400">Please provide a reason for rejection.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDecisionDialog} disabled={submitting} className="border-white/10">
              Cancel
            </Button>
            <Button
              onClick={submitDecision}
              disabled={submitting || (decisionDialog.status === "rejected" && !reason.trim())}
              className={decisionDialog.status === "rejected"
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-emerald-600 hover:bg-emerald-500 text-white"}
            >
              {submitting
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : decisionDialog.status === "approved" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PagePlaceholder>
  );
};

export default Approvals;
