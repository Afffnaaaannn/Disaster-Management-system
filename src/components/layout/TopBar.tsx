import { SidebarTrigger } from "@/components/ui/sidebar";
import { useApp, ROLE_LABELS } from "@/context/AppContext";
import { Switch } from "@/components/ui/switch";
import { Bell, AlertTriangle, Activity, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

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
        "h-14 border-b bg-background/80 backdrop-blur-md sticky top-0 z-40 flex items-center gap-3 px-3 transition-colors duration-300",
        disasterMode ? "border-red-500/50" : "border-white/[0.07]"
      )}
    >
      <SidebarTrigger />

      <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
        <span className="hidden md:inline text-emerald-400/90 font-semibold tracking-wider">ONLINE</span>
        <span className="hidden lg:inline text-muted-foreground/30">·</span>
        <span className="hidden lg:inline tabular-nums">{time.toLocaleString('en-US', { timeZone: 'Asia/Karachi', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })} PKT</span>
      </div>

      <AnimatePresence>
        {disasterMode && (
          <motion.div
            initial={{ opacity: 0, x: -10, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="flex-1 mx-3 hidden md:flex"
          >
            <div className="px-3 py-1 rounded-md bg-red-500/20 border border-red-500/50 text-red-400 text-xs font-semibold uppercase tracking-widest animate-pulse">
              ⚠ Disaster Mode Active — Critical Operations Only
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!disasterMode && <div className="flex-1" />}

      <div className="flex items-center gap-2">
        <label className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
          <AlertTriangle className={cn("h-3.5 w-3.5 transition-colors duration-200", disasterMode ? "text-red-400" : "text-muted-foreground/50")} />
          <span className="hidden lg:inline">Disaster</span>
          <Switch checked={disasterMode} onCheckedChange={toggleDisasterMode} />
        </label>

        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          className="relative h-9 w-9 grid place-items-center rounded-md hover:bg-white/[0.06] transition-colors"
        >
          <Bell className={cn("h-4 w-4 transition-colors", alertCount > 0 ? "text-red-400" : "text-muted-foreground")} />
          <AnimatePresence>
            {alertCount > 0 && (
              <motion.span
                key="badge"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 17 }}
                className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-500 text-[10px] font-bold text-white grid place-items-center"
              >
                {alertCount}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <div className="hidden md:flex flex-col items-end leading-tight pl-2.5 border-l border-white/[0.08]">
          <span className="text-xs font-medium">{userName}</span>
          {role && (
            <span className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/60">
              {ROLE_LABELS[role]}
            </span>
          )}
        </div>

        <Button
          variant="ghost" size="icon" onClick={signOut} title="Sign out"
          className="hover:bg-white/[0.06] hover:text-red-400 transition-colors"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
