"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Wallet, TrendingUp, TrendingDown, Plus, Loader2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid,
} from "recharts";
import { useLiveTable } from "@/hooks/useLiveData";
import { useMemo, useState, useEffect, useRef } from "react";
import { format, startOfDay, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, animate } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

const PIE_COLORS = ["#ef4444", "#f97316", "#eab308", "#3b82f6", "#8b5cf6"];

function CountUp({ value, prefix = "" }: { value: number; prefix?: string }) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);
  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    const ctrl = animate(from, value, {
      duration: 0.9, ease: [0.25, 0.1, 0.25, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return ctrl.stop;
  }, [value]);
  return <>{prefix}{display.toLocaleString()}</>;
}

const Finance = () => {
  const { role } = useApp();
  const { data: txns, refetch: refetchTxns } = useLiveTable("transactions", { orderBy: "occurred_at" });
  const { data: disasters, refetch: refetchDisasters } = useLiveTable("disaster_events", { orderBy: "start_date" });
  const canCreate = role === "admin" || role === "finance";

  const series = useMemo(() => {
    const days: { day: string; donations: number; expenses: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = startOfDay(subDays(new Date(), i));
      days.push({ day: format(d, "EEE"), donations: 0, expenses: 0 });
    }
    txns.forEach((t: any) => {
      const d   = startOfDay(new Date(t.occurred_at));
      const idx = 6 - Math.floor((Date.now() - d.getTime()) / 86_400_000);
      if (idx < 0 || idx > 6) return;
      const amt = Number(t.amount);
      if (t.type === "donation") days[idx].donations += amt;
      else days[idx].expenses += amt;
    });
    return days;
  }, [txns]);

  const pie = useMemo(() => {
    const cats: Record<string, number> = {};
    txns.filter((t: any) => t.type === "expense").forEach((t: any) => {
      cats[t.category] = (cats[t.category] ?? 0) + Number(t.amount);
    });
    return Object.entries(cats).map(([name, value]) => ({ name, value }));
  }, [txns]);

  const totalDonations = useMemo(() =>
    txns.filter((t: any) => t.type === "donation").reduce((s: number, t: any) => s + Number(t.amount), 0), [txns]);
  const totalExpenses  = useMemo(() =>
    txns.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + Number(t.amount), 0), [txns]);

  const [open, setOpen] = useState(false);
  const [type, setType] = useState("donation");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!amt || !category) return toast.error("Amount and category required");
    setBusy(true);
    try {
      await api.finance.createTransaction({ type, amount: amt, category, description });
      toast.success("Transaction logged");
      setAmount(""); setCategory(""); setDescription(""); setOpen(false);
      refetchTxns();
    } catch (err: any) {
      toast.error("Failed", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const net = totalDonations - totalExpenses;

  return (
    <PagePlaceholder title="Finance" subtitle="Donations · expenses · disaster budgets" icon={Wallet} accentColor="text-emerald-400">
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-white/[0.04] border border-white/10">
          <TabsTrigger value="overview"      className="data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-400 !text-white">Overview</TabsTrigger>
          <TabsTrigger value="disasters"     className="data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-400 !text-white">Disaster Budgets</TabsTrigger>
          <TabsTrigger value="transactions"  className="data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-400 !text-white">Transactions</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-5 space-y-4">
          {canCreate && (
            <div className="flex justify-end">
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-500/20">
                      <Plus className="h-3.5 w-3.5 mr-1.5" /> Log transaction
                    </Button>
                  </motion.div>
                </DialogTrigger>
                <DialogContent className="bg-[hsl(var(--panel))] border-white/10">
                  <DialogHeader><DialogTitle>New transaction</DialogTitle></DialogHeader>
                  <div className="space-y-3 pt-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Type</Label>
                      <Select value={type} onValueChange={setType}>
                        <SelectTrigger className="bg-[hsl(var(--input))] border-white/10 text-white"><SelectValue /></SelectTrigger>
                        <SelectContent className="text-white">
                          <SelectItem value="donation" className="text-white">Donation</SelectItem>
                          <SelectItem value="expense" className="text-white">Expense</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Amount</Label>
                      <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="bg-[hsl(var(--input))] border-white/10 text-black placeholder:text-gray-500" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Category</Label>
                      <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Medical, Logistics…" className="bg-[hsl(var(--input))] border-white/10 text-black placeholder:text-gray-500" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Description</Label>
                      <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="bg-[hsl(var(--input))] border-white/10 resize-none text-black placeholder:text-gray-500" />
                    </div>
                    <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                      <Button onClick={submit} disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500">
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save transaction"}
                      </Button>
                    </motion.div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Total Donations", value: totalDonations, prefix: "PKR ", color: "text-emerald-400", ring: "ring-emerald-500/20", gradient: "from-emerald-500/[0.07]", Icon: ArrowUpRight },
              { label: "Total Expenses",  value: totalExpenses,  prefix: "PKR ", color: "text-red-400",     ring: "ring-red-500/20",     gradient: "from-red-500/[0.07]",     Icon: ArrowDownRight },
              { label: "Net Balance",     value: Math.abs(net),  prefix: "PKR ", color: net >= 0 ? "text-emerald-400" : "text-red-400", ring: net >= 0 ? "ring-emerald-500/20" : "ring-red-500/20", gradient: net >= 0 ? "from-emerald-500/[0.06]" : "from-red-500/[0.06]", Icon: net >= 0 ? TrendingUp : TrendingDown },
            ].map(({ label, value, prefix, color, ring, gradient, Icon }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07, duration: 0.3 }}
                whileHover={{ y: -2, boxShadow: "0 12px 30px rgba(0,0,0,0.35)" }}
                className={cn("relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-4 ring-1", ring)}
              >
                <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent pointer-events-none", gradient)} />
                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">{label}</div>
                    <div className={cn("text-2xl font-bold tabular-nums mt-1", color)}>
                      <CountUp value={value} prefix={prefix} />
                    </div>
                    {label === "Net Balance" && (
                      <div className={cn("text-xs mt-0.5", net >= 0 ? "text-emerald-400/70" : "text-red-400/70")}>
                        {net >= 0 ? "surplus" : "deficit"}
                      </div>
                    )}
                  </div>
                  <Icon className={cn("h-5 w-5 mt-0.5 shrink-0 opacity-60", color)} />
                </div>
              </motion.div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.3 }}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-4 lg:col-span-2 h-64"
            >
              <div className="text-sm font-semibold">Donations vs Expenses</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono mb-3">7-day trend</div>
              <ResponsiveContainer width="100%" height="80%">
                <LineChart data={series}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
                  <XAxis dataKey="day" stroke="rgba(255,255,255,0.3)" fontSize={11} />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={11} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }}
                    cursor={{ stroke: "rgba(255,255,255,0.1)" }}
                  />
                  <Line type="monotone" dataKey="donations" stroke="#34d399" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="expenses"  stroke="#f87171" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.27, duration: 0.3 }}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-4 h-64"
            >
              <div className="text-sm font-semibold">Expense Categories</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono mb-3">All time</div>
              <ResponsiveContainer width="100%" height="80%">
                <PieChart>
                  <Pie data={pie} dataKey="value" innerRadius={45} outerRadius={72} stroke="none">
                    {pie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>
          </div>
        </TabsContent>

        {/* Disaster Budgets */}
        <TabsContent value="disasters" className="mt-5">
          <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-3">
            {disasters && disasters.length > 0 ? (
              disasters.map((d: any) => {
                const budgetPct   = d.budget > 0 ? Math.min((d.spent / d.budget) * 100, 100) : 0;
                const isOverBudget = d.spent > d.budget;
                return (
                  <motion.div
                    key={d.id}
                    variants={staggerItem}
                    whileHover={{ y: -1, boxShadow: "0 8px 24px rgba(0,0,0,0.28)" }}
                    className={cn(
                      "rounded-xl border bg-white/[0.03] p-4 transition-shadow",
                      isOverBudget ? "border-red-500/30 ring-1 ring-red-500/20" : "border-white/10",
                    )}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-semibold text-sm">{d.name}</div>
                        <div className="text-xs text-muted-foreground font-mono mt-0.5">
                          {d.type} · {new Date(d.start_date).toLocaleDateString()}
                        </div>
                      </div>
                      {isOverBudget && (
                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
                          Over Budget
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Budget usage</span>
                        <span className="font-mono tabular-nums">
                          PKR {d.spent.toLocaleString()} / PKR {d.budget.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          className={cn("h-full rounded-full", isOverBudget ? "bg-red-500" : "bg-emerald-500")}
                          initial={{ width: 0 }}
                          animate={{ width: `${budgetPct}%` }}
                          transition={{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 }}
                        />
                      </div>
                      <div className="text-xs text-muted-foreground font-mono">{budgetPct.toFixed(1)}% used</div>
                    </div>
                  </motion.div>
                );
              })
            ) : (
              <motion.div variants={staggerItem} className="rounded-xl border border-white/10 bg-white/[0.02] py-16 text-center">
                <Wallet className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No disaster events yet.</p>
              </motion.div>
            )}
          </motion.div>
        </TabsContent>

        {/* Transactions */}
        <TabsContent value="transactions" className="mt-5">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-semibold">Recent Transactions</span>
              <span className="text-xs text-muted-foreground font-mono">{txns.length} total</span>
            </div>
            <motion.div variants={staggerContainer} initial="initial" animate="animate" className="divide-y divide-white/[0.05]">
              {txns.slice(0, 20).map((t: any) => {
                const positive = t.type === "donation";
                const amt = Number(t.amount);
                return (
                  <motion.div
                    key={t.id}
                    variants={staggerItem}
                    whileHover={{ backgroundColor: "rgba(255,255,255,0.02)" }}
                    className="px-4 py-3 flex items-center gap-3 transition-colors"
                  >
                    <div className={cn(
                      "h-7 w-7 rounded-full grid place-items-center shrink-0",
                      positive ? "bg-emerald-500/10" : "bg-red-500/10",
                    )}>
                      {positive
                        ? <ArrowUpRight   className="h-3.5 w-3.5 text-emerald-400" />
                        : <ArrowDownRight className="h-3.5 w-3.5 text-red-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{t.description ?? t.category}</div>
                      <div className="text-xs text-muted-foreground font-mono">{t.category}</div>
                    </div>
                    {t.created_by_name && (
                      <div className="hidden md:block text-xs text-muted-foreground truncate max-w-[120px]">
                        {t.created_by_name}
                      </div>
                    )}
                    <div className={cn("font-mono tabular-nums text-sm font-semibold shrink-0", positive ? "text-emerald-400" : "text-red-400")}>
                      {positive ? "+" : "−"}PKR {amt.toLocaleString()}
                    </div>
                    <div className="hidden sm:block text-xs text-muted-foreground font-mono w-28 text-right shrink-0">
                      {format(new Date(t.occurred_at), "MMM d, HH:mm")}
                    </div>
                  </motion.div>
                );
              })}
              {txns.length === 0 && (
                <div className="px-4 py-12 text-center">
                  <TrendingUp className="h-8 w-8 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No transactions yet.</p>
                </div>
              )}
            </motion.div>
          </div>
        </TabsContent>
      </Tabs>
    </PagePlaceholder>
  );
};

export default Finance;
