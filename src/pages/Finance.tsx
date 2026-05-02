"use client";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { Wallet, TrendingUp, TrendingDown, Plus, Loader2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { useLiveTable } from "@/hooks/useLiveData";
import { useMemo, useState } from "react";
import { format, startOfDay, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { toast } from "sonner";

const PIE_COLORS = ["#ef4444", "#f97316", "#eab308", "#3b82f6"];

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
      const d = startOfDay(new Date(t.occurred_at));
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

  const totalDonations = useMemo(() => txns.filter((t: any) => t.type === "donation").reduce((sum: number, t: any) => sum + Number(t.amount), 0), [txns]);
  const totalExpenses  = useMemo(() => txns.filter((t: any) => t.type === "expense").reduce((sum: number, t: any) => sum + Number(t.amount), 0), [txns]);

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

  return (
    <PagePlaceholder title="Finance" subtitle="Donations, expenses, disaster budgets" icon={Wallet}>
      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="disasters">Disaster Budgets</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-4">
          {canCreate && (
            <div className="flex justify-end">
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="h-3.5 w-3.5 mr-1.5" /> Log transaction</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>New transaction</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs">Type</Label>
                      <Select value={type} onValueChange={setType}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="donation">Donation</SelectItem>
                          <SelectItem value="expense">Expense</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Amount (USD)</Label>
                      <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs">Category</Label>
                      <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Medical, Logistics, …" />
                    </div>
                    <div>
                      <Label className="text-xs">Description</Label>
                      <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
                    </div>
                    <Button onClick={submit} disabled={busy} className="w-full">
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Donations</p>
                  <p className="text-2xl font-bold text-green-600">${totalDonations.toLocaleString()}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-600 opacity-50" />
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Expenses</p>
                  <p className="text-2xl font-bold text-red-600">${totalExpenses.toLocaleString()}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-red-600 opacity-50" />
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="panel p-4 lg:col-span-2 h-72">
              <div className="text-sm font-semibold">Donations vs Expenses</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono mb-2">7-day trend</div>
              <ResponsiveContainer width="100%" height="85%">
                <LineChart data={series}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                  <Line type="monotone" dataKey="donations" stroke="#22c55e" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="expenses"  stroke="#ef4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="panel p-4 h-72">
              <div className="text-sm font-semibold">Expense Categories</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono mb-2">All time</div>
              <ResponsiveContainer width="100%" height="85%">
                <PieChart>
                  <Pie data={pie} dataKey="value" innerRadius={50} outerRadius={80} stroke="hsl(var(--background))">
                    {pie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="disasters" className="mt-6">
          <div className="space-y-4">
            {disasters && disasters.length > 0 ? (
              disasters.map((d: any) => {
                const budgetPct = d.budget > 0 ? (d.spent / d.budget) * 100 : 0;
                const isOverBudget = d.spent > d.budget;
                return (
                  <Card key={d.id} className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold">{d.name}</h3>
                        <p className="text-xs text-muted-foreground">{d.type} · {new Date(d.start_date).toLocaleDateString()}</p>
                      </div>
                      {isOverBudget && <Badge className="bg-red-100 text-red-800">Over Budget</Badge>}
                    </div>
                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between text-sm">
                        <span>Budget Usage</span>
                        <span className="font-mono">${d.spent.toLocaleString()} / ${d.budget.toLocaleString()}</span>
                      </div>
                      <Progress value={Math.min(budgetPct, 100)} />
                      <p className="text-xs text-muted-foreground">{budgetPct.toFixed(1)}%</p>
                    </div>
                  </Card>
                );
              })
            ) : (
              <div className="text-center text-sm text-muted-foreground p-6 border rounded-lg">No disaster events yet.</div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="transactions" className="mt-6">
          <div className="panel">
            <div className="px-4 py-3 border-b border-border text-sm font-semibold">Recent Transactions</div>
            <div className="divide-y divide-border/60">
              {txns.slice(0, 20).map((t: any) => {
                const positive = t.type === "donation";
                const amt = Number(t.amount);
                return (
                  <div key={t.id} className="px-4 py-3 flex items-center gap-3">
                    <div className={positive ? "text-green-600" : "text-red-500"}>
                      {positive ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{t.description ?? t.category}</div>
                      <div className="text-xs text-muted-foreground font-mono">{t.category} · {t.type}</div>
                    </div>
                    <div className={`font-mono tabular-nums ${positive ? "text-green-600" : "text-red-500"}`}>
                      {positive ? "+" : "−"}${amt.toLocaleString()}
                    </div>
                    <div className="hidden sm:block text-xs text-muted-foreground font-mono w-32 text-right">
                      {format(new Date(t.occurred_at), "MMM d, HH:mm")}
                    </div>
                  </div>
                );
              })}
              {txns.length === 0 && (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">No transactions yet.</div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </PagePlaceholder>
  );
};

export default Finance;
