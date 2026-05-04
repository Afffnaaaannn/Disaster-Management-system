"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Siren, MapPin, Loader2, ChevronDown, Clock, Tag, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useState } from "react";
import { useLiveTable } from "@/hooks/useLiveData";
import { api } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

const SEVERITY_LABEL: Record<string, string> = {
  critical: "Critical", high: "High", medium: "Medium", low: "Low",
};
const STATUS_LABEL: Record<string, string> = {
  open: "Open", assigned: "Assigned", in_progress: "In Progress", resolved: "Resolved",
};
const SEVERITY_STYLES: Record<string, { dot: string; badge: string; glow?: boolean }> = {
  critical: { dot: "bg-red-500",    badge: "bg-red-500/15 text-red-400 border-red-500/30 border",    glow: true },
  high:     { dot: "bg-orange-500", badge: "bg-orange-500/15 text-orange-400 border-orange-500/30 border" },
  medium:   { dot: "bg-amber-500",  badge: "bg-amber-500/15 text-amber-400 border-amber-500/30 border" },
  low:      { dot: "bg-emerald-500",badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border" },
};
const STATUS_STYLES: Record<string, string> = {
  open:        "bg-red-500/10 text-red-400 border-red-500/25 border",
  assigned:    "bg-blue-500/10 text-blue-400 border-blue-500/25 border",
  in_progress: "bg-amber-500/10 text-amber-400 border-amber-500/25 border",
  resolved:    "bg-emerald-500/10 text-emerald-400 border-emerald-500/25 border",
};

const Incidents = () => {
  const { user } = useApp();
  const { data: incidents, refetch } = useLiveTable("incidents", { orderBy: "reported_at" });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("fire");
  const [severity, setSeverity] = useState("high");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleGeolocate = () => {
    if (!navigator.geolocation) return toast.error("Geolocation unavailable");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({ lat: p.coords.latitude, lng: p.coords.longitude });
        toast.success("Location captured", {
          description: `${p.coords.latitude.toFixed(4)}, ${p.coords.longitude.toFixed(4)}`,
        });
      },
      () => toast.error("Could not get location"),
    );
  };

  const handleSubmit = async () => {
    if (!title.trim()) return toast.error("Title required");
    setBusy(true);
    const code = `INC-${Math.floor(2000 + Math.random() * 8000)}`;
    const lat = coords?.lat ?? 24.8607 + (Math.random() - 0.5) * 0.05;
    const lng = coords?.lng ?? 67.0011 + (Math.random() - 0.5) * 0.05;
    try {
      await api.incidents.create({
        code, title, description, type, severity, lat, lng,
        address: coords ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : "Unknown location",
      });
      toast.success("Incident logged", { description: code });
      setTitle(""); setDescription(""); setCoords(null);
      refetch();
    } catch (err: any) {
      toast.error("Failed to log incident", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PagePlaceholder title="Incidents" subtitle="Operator console" icon={Siren} accentColor="text-red-400">
      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-4">

        {/* Quick Report Panel */}
        <motion.div
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-sm p-5 space-y-4 h-fit ring-1 ring-red-500/10"
        >
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <div className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
              <span className="text-sm font-semibold">Quick Report</span>
            </div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
              One-click emergency logging
            </p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Title</Label>
              <Input
                placeholder="Brief summary of the emergency…"
                className="bg-white/[0.04] border-white/10 focus:border-red-500/50 focus:ring-red-500/20 transition-colors h-9 text-black placeholder:text-gray-500"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger className="bg-white/[0.04] border-white/10 h-9 text-xs text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="text-white">
                    {["fire", "flood", "medical", "accident", "earthquake", "structural"].map((t) => (
                      <SelectItem key={t} value={t} className="capitalize text-white">{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Severity</Label>
                <Select value={severity} onValueChange={setSeverity}>
                  <SelectTrigger className="bg-white/[0.04] border-white/10 h-9 text-xs text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="text-white">
                    {["critical", "high", "medium", "low"].map((s) => (
                      <SelectItem key={s} value={s} className="text-white">{SEVERITY_LABEL[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Textarea
                placeholder="What's happening? Any additional context…"
                rows={3}
                className="bg-white/[0.04] border-white/10 focus:border-red-500/50 resize-none text-sm text-black placeholder:text-gray-500"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "w-full border-white/10 bg-white/[0.03] text-sm transition-colors",
                  coords && "border-emerald-500/40 text-emerald-400 bg-emerald-500/5",
                )}
                onClick={handleGeolocate}
              >
                <MapPin className="h-3.5 w-3.5 mr-2" />
                {coords
                  ? `📍 ${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`
                  : "Capture current location"}
              </Button>
            </motion.div>

            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
              <Button
                className="w-full bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-500/20 transition-all"
                onClick={handleSubmit}
                disabled={busy}
              >
                {busy
                  ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                  : <Siren className="h-3.5 w-3.5 mr-2" />}
                {busy ? "Logging…" : "Submit Emergency Report"}
              </Button>
            </motion.div>
          </div>
        </motion.div>

        {/* Incident List */}
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: "easeOut", delay: 0.05 }}
          className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold">All Incidents</span>
              <span className="ml-2 text-xs text-muted-foreground font-mono">
                {incidents.length} total
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </div>
          </div>

          <motion.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="divide-y divide-white/[0.05]"
          >
            {incidents.map((i: any) => {
              const sev = SEVERITY_STYLES[i.severity] ?? SEVERITY_STYLES.low;
              const expanded = expandedId === i.id;
              return (
                <motion.div
                  key={i.id}
                  variants={staggerItem}
                  layout
                  className="group"
                >
                  <button
                    onClick={() => setExpandedId(expanded ? null : i.id)}
                    className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/[0.03] transition-colors"
                  >
                    <span className={cn(
                      "h-2.5 w-2.5 rounded-full shrink-0 transition-shadow",
                      sev.dot,
                      i.severity === "critical" && "animate-pulse shadow-lg shadow-red-500/50",
                    )} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate group-hover:text-slate-100 transition-colors">
                        {i.title}
                      </div>
                      <div className="text-xs text-muted-foreground truncate font-mono">
                        {i.code} · {i.address ?? "Unknown location"}
                      </div>
                    </div>
                    <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0", sev.badge)}>
                      {SEVERITY_LABEL[i.severity]}
                    </span>
                    <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full hidden sm:inline-block shrink-0", STATUS_STYLES[i.status])}>
                      {STATUS_LABEL[i.status]}
                    </span>
                    <div className="hidden md:block text-xs text-muted-foreground font-mono w-24 text-right shrink-0">
                      {formatDistanceToNow(new Date(i.reported_at), { addSuffix: true })}
                    </div>
                    <ChevronDown className={cn(
                      "h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform duration-200",
                      expanded && "rotate-180",
                    )} />
                  </button>

                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        key="detail"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white/[0.02]">
                          <div className="flex items-start gap-2 text-xs">
                            <Tag className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <div className="text-muted-foreground mb-0.5">Type</div>
                              <div className="capitalize font-medium">{i.type}</div>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 text-xs">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <div className="text-muted-foreground mb-0.5">Reported</div>
                              <div className="font-mono">{new Date(i.reported_at).toLocaleString()}</div>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 text-xs">
                            <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <div className="text-muted-foreground mb-0.5">Status</div>
                              <div className="capitalize font-medium">{STATUS_LABEL[i.status]}</div>
                            </div>
                          </div>
                          {i.description && (
                            <div className="sm:col-span-3 text-xs text-muted-foreground leading-relaxed border-t border-white/[0.06] pt-2 mt-1">
                              {i.description}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}

            {incidents.length === 0 && (
              <motion.div
                variants={staggerItem}
                className="px-4 py-16 text-center"
              >
                <Siren className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No incidents reported yet.</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Use the quick report panel to log the first one.</p>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      </div>
    </PagePlaceholder>
  );
};

export default Incidents;
