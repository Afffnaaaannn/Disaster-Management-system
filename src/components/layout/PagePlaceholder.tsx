"use client";
import { ReactNode } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { LucideIcon, Construction } from "lucide-react";
import { motion } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

export function PagePlaceholder({
  title,
  subtitle,
  icon: Icon,
  children,
  accentColor = "text-primary",
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  children?: ReactNode;
  accentColor?: string;
}) {
  return (
    <AppLayout>
      <motion.div
        className="p-4 lg:p-6 space-y-4"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        <motion.header variants={staggerItem} className="flex items-center gap-3 pb-1">
          <div className={`h-10 w-10 rounded-xl bg-white/[0.06] border border-white/10 grid place-items-center ${accentColor}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            <p className="text-xs uppercase tracking-widest text-muted-foreground font-mono">{subtitle}</p>
          </div>
        </motion.header>

        <motion.div variants={staggerItem}>
          {children ?? (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-12 text-center">
              <Construction className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-40" />
              <div className="text-sm text-muted-foreground">Module coming soon.</div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AppLayout>
  );
}
