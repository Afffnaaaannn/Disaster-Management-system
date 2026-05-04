import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Incident, SEVERITY_LABEL, STATUS_LABEL } from "@/data/mock";
import { Button } from "@/components/ui/button";
import { MapPin, Users, Package, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const SEVERITY_BADGE: Record<Incident["severity"], string> = {
  critical: "bg-red-500/15 text-red-400 border-red-500/30 border",
  high:     "bg-orange-500/15 text-orange-400 border-orange-500/30 border",
  medium:   "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
  low:      "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
};

const STATUS_BADGE: Record<Incident["status"], string> = {
  open:        "bg-red-500/10 text-red-400 border-red-500/25 border",
  assigned:    "bg-blue-500/10 text-blue-400 border-blue-500/25 border",
  in_progress: "bg-amber-500/10 text-amber-400 border-amber-500/25 border",
  resolved:    "bg-emerald-500/10 text-emerald-400 border-emerald-500/25 border",
};

interface IncidentDetailProps {
  incident: Incident | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IncidentDetail({ incident, open, onOpenChange }: IncidentDetailProps) {
  if (!incident) return null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md bg-background border-white/[0.08] overflow-y-auto">
        <SheetHeader className="space-y-3 pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("text-[10px] uppercase font-semibold px-2.5 py-1 rounded-full", SEVERITY_BADGE[incident.severity])}>
              {SEVERITY_LABEL[incident.severity]}
            </span>
            <span className={cn("text-[10px] uppercase font-semibold px-2.5 py-1 rounded-full", STATUS_BADGE[incident.status])}>
              {STATUS_LABEL[incident.status]}
            </span>
            <span className="ml-auto text-[10px] font-mono text-muted-foreground/60">{incident.id}</span>
          </div>
          <SheetTitle className="text-base leading-tight font-semibold">{incident.title}</SheetTitle>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {incident.address}
          </div>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          <Section icon={AlertTriangle} title="Description">
            <p className="text-sm text-muted-foreground leading-relaxed">
              {incident.description || <span className="italic opacity-60">No description provided.</span>}
            </p>
          </Section>

          <Section icon={Clock} title="Timeline">
            <div className="text-xs text-muted-foreground font-mono">
              Reported {formatDistanceToNow(incident.reportedAt, { addSuffix: true })}
            </div>
          </Section>

          <Section icon={Users} title="Assigned team">
            {(incident as any).assignedTeam ? (
              <div className="text-sm font-medium">{(incident as any).assignedTeam}</div>
            ) : (
              <div className="text-xs text-muted-foreground/60 italic">No team assigned yet</div>
            )}
          </Section>

          <Section icon={Package} title="Resources required">
            {incident.resourcesNeeded.length === 0 ? (
              <div className="text-xs text-muted-foreground/60 italic">None requested</div>
            ) : (
              <ul className="space-y-1.5">
                {incident.resourcesNeeded.map((r) => (
                  <li key={r.name} className="flex items-center justify-between text-sm">
                    <span>{r.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">×{r.qty}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <div className="pt-3 grid grid-cols-2 gap-2">
            <Button 
              variant="default" 
              size="sm" 
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => toast.success("Team assigned successfully")}
            >
              <Users className="h-3.5 w-3.5 mr-1.5" />
              Assign Team
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="border-white/10 hover:bg-white/[0.06]"
              onClick={() => toast.success("Resources allocated successfully")}
            >
              <Package className="h-3.5 w-3.5 mr-1.5" />
              Allocate
            </Button>
            <Button
              variant="outline" 
              size="sm"
              className="col-span-2 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
              onClick={() => toast.success("Incident marked as resolved")}
            >
              <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
              Mark Resolved
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Users; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex items-center gap-1.5 mb-2 text-[10px] uppercase tracking-widest text-muted-foreground/60 font-mono">
        <Icon className="h-3 w-3" />
        {title}
      </div>
      {children}
    </div>
  );
}
