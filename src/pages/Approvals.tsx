"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ClipboardCheck, Check, X, Clock, MessageSquare, AlertCircle } from "lucide-react";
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

const STEPS = ["Request", "Pending", "Approved", "Executed"] as const;

const Approvals = () => {
  const { role } = useApp();
  const { data: approvals, refetch } = useLiveTable("approvals", { orderBy: "created_at" });
  const canDecide = role === "admin" || role === "finance" || role === "warehouse";

  const [decisionDialog, setDecisionDialog] = useState<{
    open: boolean;
    approval: any | null;
    status: "approved" | "rejected" | null;
  }>({ open: false, approval: null, status: null });

  const [reason, setReason] = useState("");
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
    <PagePlaceholder title="Approvals" subtitle="Workflow queue" icon={ClipboardCheck}>
      <div className="space-y-3">
        {approvals.map((r: any) => {
          const step = r.status === "pending" ? 1 : r.status === "approved" ? 2 : r.status === "rejected" ? 1 : 0;
          return (
            <div key={r.id} className="panel p-4">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-mono text-muted-foreground">{r.id.slice(0, 8).toUpperCase()} · {r.kind}</div>
                  <div className="text-sm font-medium mt-0.5">{r.title}</div>
                  {r.description && <div className="text-xs text-muted-foreground">{r.description}</div>}
                  {r.amount && <div className="text-xs text-muted-foreground font-mono mt-1">${Number(r.amount).toLocaleString()}</div>}
                  {(r.reason || r.reviewer_comments) && r.status !== "pending" && (
                    <div className="mt-2 p-2 bg-muted/50 rounded border border-border/50">
                      <div className="flex items-start gap-2">
                        <MessageSquare className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-muted-foreground">{r.reason || r.reviewer_comments}</p>
                      </div>
                    </div>
                  )}
                </div>
                {canDecide && r.status === "pending" && (
                  <div className="flex gap-2 flex-shrink-0">
                    <Button size="sm" variant="outline" className="border-green-400 text-green-600 hover:bg-green-50" onClick={() => openDecisionDialog(r, "approved")}>
                      <Check className="h-3.5 w-3.5 mr-1.5" /> Approve
                    </Button>
                    <Button size="sm" variant="outline" className="border-red-400 text-red-600 hover:bg-red-50" onClick={() => openDecisionDialog(r, "rejected")}>
                      <X className="h-3.5 w-3.5 mr-1.5" /> Reject
                    </Button>
                  </div>
                )}
                {r.status !== "pending" && (
                  <span className={cn(
                    "text-[10px] uppercase tracking-widest font-mono px-2 py-1 rounded flex-shrink-0",
                    r.status === "approved" && "bg-green-100 text-green-800",
                    r.status === "rejected" && "bg-red-100 text-red-800"
                  )}>
                    {r.status}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-2">
                {STEPS.map((label, i) => {
                  const done = i <= step;
                  const active = i === step;
                  return (
                    <div key={label} className="flex items-center gap-2 flex-1">
                      <div className={cn(
                        "h-7 w-7 rounded-full grid place-items-center text-[10px] font-bold border-2",
                        done ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground",
                        active && "ring-2 ring-primary/40"
                      )}>
                        {done && i < step ? <Check className="h-3.5 w-3.5" /> : active ? <Clock className="h-3.5 w-3.5" /> : i + 1}
                      </div>
                      <div className="flex-1">
                        <div className={cn("text-[11px] uppercase tracking-widest font-mono", done ? "text-foreground" : "text-muted-foreground")}>
                          {label}
                        </div>
                        {i < STEPS.length - 1 && <div className={cn("h-px mt-1", done ? "bg-primary" : "bg-border")} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {approvals.length === 0 && (
          <div className="panel p-6 text-center text-sm text-muted-foreground">No approval requests yet.</div>
        )}
      </div>

      <Dialog open={decisionDialog.open} onOpenChange={closeDecisionDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {decisionDialog.status === "approved"
                ? <><Check className="h-5 w-5 text-green-600" /> Approve Request</>
                : <><AlertCircle className="h-5 w-5 text-red-600" /> Reject Request</>}
            </DialogTitle>
            <DialogDescription>
              {decisionDialog.approval?.title}
              {decisionDialog.approval?.amount && (
                <div className="text-sm font-mono mt-1">${Number(decisionDialog.approval.amount).toLocaleString()}</div>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="decision-reason" className="text-sm">
                Decision Reason / Comments {decisionDialog.status === "rejected" && <span className="text-red-600">*</span>}
              </Label>
              <Textarea
                id="decision-reason"
                placeholder={decisionDialog.status === "rejected" ? "Explain why this request is being rejected..." : "Optional: Add any comments..."}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-2 min-h-20"
              />
            </div>
            {decisionDialog.status === "rejected" && !reason && (
              <div className="flex gap-2 p-3 bg-red-50 rounded border border-red-200">
                <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-600">Please provide a reason for rejection.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDecisionDialog} disabled={submitting}>Cancel</Button>
            <Button
              onClick={submitDecision}
              disabled={submitting || (decisionDialog.status === "rejected" && !reason.trim())}
              className={decisionDialog.status === "rejected" ? "bg-red-600 hover:bg-red-700" : ""}
            >
              {submitting ? "Processing..." : decisionDialog.status === "approved" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PagePlaceholder>
  );
};

export default Approvals;
