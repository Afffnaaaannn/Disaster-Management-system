"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Map, Play, Loader2, CheckCircle2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useLiveTable } from "@/hooks/useLiveData";
import { api } from "@/lib/api-client";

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
      toast.success(`Status updated`, { description: next.replace("_", " ") });
      refetch();
    } catch (err: any) {
      toast.error("Update failed", { description: err.message });
    }
  };

  return (
    <PagePlaceholder title="Field Tasks" subtitle="Assigned to you" icon={Map}>
      <div className="grid gap-3">
        {myTasks.map((t: any) => {
          const status = t.status;
          return (
            <div key={t.id} className="panel p-4 flex flex-col md:flex-row md:items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-muted-foreground">{t.code}</span>
                  <span className={cn(
                    "text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded",
                    status === "assigned"    && "bg-blue-100 text-blue-800",
                    status === "in_progress" && "bg-orange-100 text-orange-800",
                    status === "resolved"    && "bg-green-100 text-green-800",
                    status === "open"        && "bg-red-100 text-red-800",
                  )}>
                    {status.replace("_", " ")}
                  </span>
                </div>
                <div className="text-sm font-medium mt-1">{t.title}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                  <MapPin className="h-3 w-3" /> {t.address ?? "Unknown"}
                </div>
              </div>
              <div className="flex gap-2">
                {(status === "assigned" || status === "open") && (
                  <Button size="sm" onClick={() => advance(t.id, "assigned")}>
                    <Play className="h-3.5 w-3.5 mr-1.5" /> Start
                  </Button>
                )}
                {status === "in_progress" && (
                  <>
                    <Button size="sm" variant="outline" disabled className="border-orange-400 text-orange-600">
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> In progress
                    </Button>
                    <Button size="sm" className="bg-green-600 text-white hover:bg-green-700" onClick={() => advance(t.id, "in_progress")}>
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Complete
                    </Button>
                  </>
                )}
              </div>
            </div>
          );
        })}
        {myTasks.length === 0 && (
          <div className="panel p-6 text-center text-sm text-muted-foreground">No active tasks assigned.</div>
        )}
      </div>
    </PagePlaceholder>
  );
};

export default Field;
