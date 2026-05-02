import { SidebarTrigger } from "@/components/ui/sidebar";
import { useApp, ROLE_LABELS } from "@/context/AppContext";
import { Switch } from "@/components/ui/switch";
import { Bell, AlertTriangle, Activity, LogOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function TopBar({ alertCount = 0 }: { alertCount?: number }) {
  const { role, disasterMode, toggleDisasterMode, userName, signOut } = useApp();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const i = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(i);
  }, []);

  return (
    <header
      className={cn(
        "h-14 border-b border-border bg-panel/80 backdrop-blur sticky top-0 z-40 flex items-center gap-3 px-3",
        disasterMode && "border-critical"
      )}
    >
      <SidebarTrigger />

      <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
        <Activity className="h-3.5 w-3.5 text-success" />
        <span className="hidden md:inline">SYSTEM ONLINE</span>
        <span className="hidden lg:inline">·</span>
        <span className="hidden lg:inline">{time.toUTCString().slice(17, 25)} UTC</span>
      </div>

      {disasterMode && (
        <div className="flex-1 mx-3 hidden md:flex">
          <div className="px-3 py-1 rounded-md bg-critical/20 border border-critical text-critical text-xs font-semibold uppercase tracking-widest animate-flash">
            ⚠ Disaster Mode Active — Critical Operations Only
          </div>
        </div>
      )}
      {!disasterMode && <div className="flex-1" />}

      <div className="flex items-center gap-2">
        <label className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
          <AlertTriangle className={cn("h-3.5 w-3.5", disasterMode && "text-critical")} />
          Disaster
          <Switch checked={disasterMode} onCheckedChange={toggleDisasterMode} />
        </label>

        <button className="relative h-9 w-9 grid place-items-center rounded-md hover:bg-muted transition-colors">
          <Bell className="h-4 w-4" />
          {alertCount > 0 && (
            <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-critical text-[10px] font-bold text-critical-foreground grid place-items-center animate-pulse-critical">
              {alertCount}
            </span>
          )}
        </button>

        <div className="hidden md:flex flex-col items-end leading-tight pl-2 border-l border-border">
          <span className="text-xs font-medium">{userName}</span>
          {role && (
            <Badge variant="outline" className="text-[9px] py-0 h-4 border-primary/40 text-primary">
              {ROLE_LABELS[role]}
            </Badge>
          )}
        </div>

        <Button variant="ghost" size="icon" onClick={signOut} title="Sign out">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
