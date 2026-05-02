import { formatDistanceToNow } from "date-fns";
import { Siren, MapPin, CheckCircle2, Users, Radio } from "lucide-react";
import { cn } from "@/lib/utils";

export type FeedEvent = {
  id: string;
  kind: "incident" | "assigned" | "resolved" | "team" | "system";
  message: string;
  ts: Date;
};

const ICON = {
  incident: Siren,
  assigned: Users,
  resolved: CheckCircle2,
  team: MapPin,
  system: Radio,
};

const TONE = {
  incident: "text-critical",
  assigned: "text-info",
  resolved: "text-success",
  team: "text-warning",
  system: "text-muted-foreground",
};

export function ActivityFeed({ events }: { events: FeedEvent[] }) {
  return (
    <div className="panel h-full flex flex-col">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">Live Activity</div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
            Real-time feed
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
          <span className="text-[10px] uppercase tracking-widest text-success font-mono">Live</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {events.map((e) => {
          const Icon = ICON[e.kind];
          return (
            <div
              key={e.id}
              className="px-4 py-3 border-b border-border/60 flex gap-3 animate-slide-in hover:bg-muted/30"
            >
              <div className={cn("mt-0.5 shrink-0", TONE[e.kind])}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm leading-snug">{e.message}</div>
                <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
                  {formatDistanceToNow(e.ts, { addSuffix: true })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
