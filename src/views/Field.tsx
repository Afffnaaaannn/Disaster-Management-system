"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Map, Play, Loader2, CheckCircle2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useLiveTable } from "@/hooks/useLiveData";
import { api } from "@/lib/api-client";
import { motion } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

const STATUS_BADGE: Record<string, string> = {
  assigned:    "bg-blue-500/15 text-blue-400 border-blue-500/30 border",
  in_progress: "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
  resolved:    "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
  open:        "bg-red-500/15 text-red-400 border-red-500/30 border",
};

const Field = () => {
  const { data: incidents, refetch } = useLiveTable("incidents", { orderBy: "reported_at" });
  const myTasks = incidents.filter((i: any) => i.assigned_team_id && i.status !== "resolved");

  const advance = async (id: string, current: string) => {
    const STATUS_FLOW = ["assigned", "in_progress", "resolved"];
    const idx = STATUS_FLOW.indexOf(current);
    const next = STATUS_FLOW[Math.min(idx + 1, STATUS_FLOW.length - 1)];
    const patch: any = { status: next };
    if (next === "resolved") patch.resolved_at = new Date().toISOString();
    try {
      await api.incidents.update(id, patch);
      toast.success("Status updated", { description: next.replace("_", " ") });
      refetch();
    } catch (err: any) {
      toast.error("Update failed", { description: err.message });
    }
  };

  return (
    <PagePlaceholder title="Field Tasks" subtitle="Assigned to you" icon={Map} accentColor="text-emerald-400">
      <motion.div variants={staggerContainer} initial="initial" animate="animate" className="grid gap-3">
        {myTasks.map((t: any) => {
          const status = t.status;
          const isActive = status === "in_progress";
          return (
            <motion.div
              key={t.id}
              variants={staggerItem}
              layout
              whileHover={{ y: -1, transition: { duration: 0.15 } }}
              className={cn(
                "rounded-xl border bg-white/[0.03] backdrop-blur-sm p-4 flex flex-col md:flex-row md:items-center gap-4",
                "hover:bg-white/[0.05] transition-colors",
                isActive ? "border-amber-500/30 ring-1 ring-amber-500/10" : "border-white/10",
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-mono text-muted-foreground">{t.code}</span>
                  <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full", STATUS_BADGE[status] ?? STATUS_BADGE.open)}>
                    {status.replace("_", " ")}
                  </span>
                  {isActive && (
                    <span className="flex items-center gap-1 text-[10px] text-amber-400 font-mono">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                      Active
                    </span>
                  )}
                </div>
                <div className="text-sm font-medium mt-1.5">{t.title}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {t.address ?? "Unknown"}
                </div>
              </div>

              <div className="flex gap-2 flex-shrink-0">
                {(status === "assigned" || status === "open") && (
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20" onClick={() => advance(t.id, "assigned")}>
                      <Play className="h-3.5 w-3.5 mr-1.5" /> Start
                    </Button>
                  </motion.div>
                )}
                {status === "in_progress" && (
                  <>
                    <Button size="sm" variant="outline" disabled className="border-amber-500/30 text-amber-400 opacity-70">
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> In progress
                    </Button>
                    <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" onClick={() => advance(t.id, "in_progress")}>
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Complete
                      </Button>
                    </motion.div>
                  </>
                )}
              </div>
            </motion.div>
          );
        })}

        {myTasks.length === 0 && (
          <motion.div variants={staggerItem}
            className="rounded-xl border border-white/10 bg-white/[0.02] p-14 text-center">
            <Map className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No active tasks assigned.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Tasks appear here when the command center assigns them to your team.</p>
          </motion.div>
        )}
      </motion.div>
    </PagePlaceholder>
  );
};

export default Field;
