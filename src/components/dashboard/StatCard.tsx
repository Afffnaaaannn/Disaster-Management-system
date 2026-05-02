"use client";
import { LucideIcon, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, animate } from "framer-motion";
import { useEffect, useState, useRef } from "react";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  trend?: string;
  tone?: "default" | "critical" | "warning" | "success" | "info";
  delta?: "up" | "down" | "neutral";
  index?: number;
}

const TONES = {
  default: {
    text: "text-slate-100",
    ring: "ring-white/10",
    iconBg: "bg-white/[0.06]",
    iconText: "text-slate-400",
    gradient: "",
  },
  critical: {
    text: "text-red-400",
    ring: "ring-red-500/30",
    iconBg: "bg-red-500/10",
    iconText: "text-red-400",
    gradient: "from-red-500/[0.08] to-transparent",
  },
  warning: {
    text: "text-amber-400",
    ring: "ring-amber-500/25",
    iconBg: "bg-amber-500/10",
    iconText: "text-amber-400",
    gradient: "from-amber-500/[0.07] to-transparent",
  },
  success: {
    text: "text-emerald-400",
    ring: "ring-emerald-500/25",
    iconBg: "bg-emerald-500/10",
    iconText: "text-emerald-400",
    gradient: "from-emerald-500/[0.07] to-transparent",
  },
  info: {
    text: "text-blue-400",
    ring: "ring-blue-500/25",
    iconBg: "bg-blue-500/10",
    iconText: "text-blue-400",
    gradient: "from-blue-500/[0.07] to-transparent",
  },
};

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    const ctrl = animate(from, value, {
      duration: 0.85,
      ease: [0.25, 0.1, 0.25, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return ctrl.stop;
  }, [value]);

  return <>{display.toLocaleString()}</>;
}

export function StatCard({
  label, value, icon: Icon, trend, tone = "default", delta, index = 0,
}: StatCardProps) {
  const t = TONES[tone];
  const isNum = typeof value === "number";

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.32, ease: "easeOut" }}
      whileHover={{ y: -2, boxShadow: "0 16px 40px rgba(0,0,0,0.4)" }}
      className={cn(
        "relative overflow-hidden rounded-xl border ring-1 p-4 cursor-default select-none",
        "bg-[hsl(var(--panel))] border-[hsl(var(--border))]",
        t.ring,
      )}
    >
      {t.gradient && (
        <div className={cn("absolute inset-0 bg-gradient-to-br pointer-events-none", t.gradient)} />
      )}

      <div className="relative flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono truncate">
            {label}
          </div>
          <div className={cn("text-3xl font-bold tabular-nums tracking-tight leading-none", t.text)}>
            {isNum ? <CountUp value={value as number} /> : value}
          </div>
          {trend && (
            <div className="flex items-center gap-1 pt-0.5">
              {delta === "up"      && <ArrowUp   className="h-3 w-3 text-emerald-400 shrink-0" />}
              {delta === "down"    && <ArrowDown  className="h-3 w-3 text-red-400 shrink-0" />}
              {delta === "neutral" && <Minus      className="h-3 w-3 text-muted-foreground shrink-0" />}
              <span className="text-xs text-muted-foreground truncate">{trend}</span>
            </div>
          )}
        </div>
        <div className={cn("h-10 w-10 rounded-lg grid place-items-center shrink-0", t.iconBg)}>
          <Icon className={cn("h-5 w-5", t.iconText)} />
        </div>
      </div>
    </motion.div>
  );
}
