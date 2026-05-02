import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Incident, SEVERITY_LABEL, STATUS_LABEL } from "@/data/mock";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Users, Package, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

const SEVERITY_CLASSES: Record<Incident["severity"], string> = {
  critical: "bg-critical text-critical-foreground",
  high: "bg-high text-high-foreground",
  medium: "bg-medium text-medium-foreground",
  low: "bg-low text-low-foreground",
};

const STATUS_CLASSES: Record<Incident["status"], string> = {
  open: "border-critical/50 text-critical",
  assigned: "border-info/50 text-info",
  in_progress: "border-warning/50 text-warning",
  resolved: "border-success/50 text-success",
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
      <SheetContent side="right" className="w-full sm:max-w-md bg-panel border-border overflow-y-auto">
        <SheetHeader className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge className={cn("uppercase tracking-wider text-[10px]", SEVERITY_CLASSES[incident.severity])}>
              {SEVERITY_LABEL[incident.severity]}
            </Badge>
            <Badge variant="outline" className={cn("uppercase tracking-wider text-[10px]", STATUS_CLASSES[incident.status])}>
              {STATUS_LABEL[incident.status]}
            </Badge>
            <span className="ml-auto text-[10px] font-mono text-muted-foreground">{incident.id}</span>
          </div>
          <SheetTitle className="text-lg leading-tight">{incident.title}</SheetTitle>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" />
            {incident.address}
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-5">
          <Section icon={AlertTriangle} title="Description">
            <p className="text-sm text-muted-foreground leading-relaxed">{incident.description}</p>
          </Section>

          <Section icon={Clock} title="Timeline">
            <div className="text-xs text-muted-foreground font-mono">
              Reported {formatDistanceToNow(incident.reportedAt, { addSuffix: true })}
            </div>
          </Section>

          <Section icon={Users} title="Assigned team">
            {incident.assignedTeam ? (
              <div className="text-sm font-medium">{incident.assignedTeam}</div>
            ) : (
              <div className="text-xs text-muted-foreground italic">No team assigned yet</div>
            )}
          </Section>

          <Section icon={Package} title="Resources required">
            {incident.resourcesNeeded.length === 0 ? (
              <div className="text-xs text-muted-foreground italic">None requested</div>
            ) : (
              <ul className="space-y-1">
                {incident.resourcesNeeded.map((r) => (
                  <li key={r.name} className="flex items-center justify-between text-sm">
                    <span>{r.name}</span>
                    <span className="font-mono text-muted-foreground">×{r.qty}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <div className="pt-2 grid grid-cols-2 gap-2">
            <Button variant="default" size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Users className="h-3.5 w-3.5 mr-1.5" />
              Assign Team
            </Button>
            <Button variant="outline" size="sm">
              <Package className="h-3.5 w-3.5 mr-1.5" />
              Allocate
            </Button>
            <Button variant="outline" size="sm" className="col-span-2 border-success/40 text-success hover:bg-success/10">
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
    <div>
      <div className="flex items-center gap-1.5 mb-2 text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
        <Icon className="h-3 w-3" />
        {title}
      </div>
      {children}
    </div>
  );
}
