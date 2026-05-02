import { formatDistanceToNow } from "date-fns";
import { Siren, MapPin, CheckCircle2, Users, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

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

const ICON_STYLE: Record<string, string> = {
  incident: "bg-red-500/15 text-red-400 border-red-500/20",
  assigned: "bg-blue-500/15 text-blue-400 border-blue-500/20",
  resolved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
  team:     "bg-amber-500/15 text-amber-400 border-amber-500/20",
  system:   "bg-white/[0.06] text-muted-foreground border-white/10",
};

export function ActivityFeed({ events }: { events: FeedEvent[] }) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence initial={false}>
          {events.map((e) => {
            const Icon = ICON[e.kind];
            return (
              <motion.div
                key={e.id}
                initial={{ opacity: 0, x: -8, height: 0 }}
                animate={{ opacity: 1, x: 0, height: "auto" }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="px-4 py-3 border-b border-white/[0.05] flex gap-3 hover:bg-white/[0.03] transition-colors"
              >
                <div className={cn(
                  "mt-0.5 shrink-0 h-7 w-7 rounded-full grid place-items-center border",
                  ICON_STYLE[e.kind]
                )}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="text-sm leading-snug">{e.message}</div>
                  <div className="text-[10px] text-muted-foreground/60 font-mono mt-0.5 uppercase tracking-wider">
                    {formatDistanceToNow(e.ts, { addSuffix: true })}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {events.length === 0 && (
          <div className="px-4 py-10 text-center text-xs text-muted-foreground font-mono uppercase tracking-widest">
            Waiting for events…
          </div>
        )}
      </div>
    </div>
  );
}
