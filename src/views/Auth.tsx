'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import type { AppRole } from "@/context/AppContext";
import { useApp } from "@/context/AppContext";

const Auth = () => {
  const router = useRouter();
  const { setSession } = useApp();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [name, setName]         = useState("");
  const [role, setRole]         = useState<AppRole>("operator");
  const [busy, setBusy]         = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user } = await api.auth.signIn({ email, password });
      setSession(user);
      toast.success("Welcome back, commander.");
      router.replace("/dashboard");
    } catch (err: any) {
      toast.error("Sign in failed", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user } = await api.auth.signUp({ email, password, display_name: name || email.split("@")[0], role });
      setSession(user);
      toast.success("Account created. You're in.");
      router.replace("/dashboard");
    } catch (err: any) {
      toast.error("Sign up failed", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative grid place-items-center bg-background p-4 overflow-hidden">
      {/* Subtle dot grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" />
      {/* Ambient glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] bg-red-600/6 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-md relative z-10"
      >
        <div className="rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-sm p-6 space-y-6 shadow-2xl">
          {/* Brand header */}
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0">
              <div className="absolute inset-0 rounded-md bg-red-600/30 blur-md" />
              <div className="relative h-10 w-10 rounded-md bg-gradient-to-br from-red-600 to-rose-700 grid place-items-center shadow-lg">
                <ShieldAlert className="h-5 w-5 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">SENTINEL Command</h1>
              <p className="text-[10px] uppercase tracking-widest font-mono text-muted-foreground">
                Authorized access only
              </p>
            </div>
          </div>

          <Tabs defaultValue="signin">
            <TabsList className="grid grid-cols-2 w-full bg-white/[0.04] border border-white/[0.08]">
              <TabsTrigger value="signin" className="data-[state=active]:bg-white/[0.08] data-[state=active]:text-foreground">Sign in</TabsTrigger>
              <TabsTrigger value="signup" className="data-[state=active]:bg-white/[0.08] data-[state=active]:text-foreground">Sign up</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="si-email" className="text-xs text-muted-foreground">Email</Label>
                  <Input
                    id="si-email" type="email" required
                    value={email} onChange={e => setEmail(e.target.value)}
                    className="bg-white/[0.04] border-white/[0.08] focus:border-white/25 focus-visible:ring-0 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="si-pass" className="text-xs text-muted-foreground">Password</Label>
                  <Input
                    id="si-pass" type="password" required
                    value={password} onChange={e => setPassword(e.target.value)}
                    className="bg-white/[0.04] border-white/[0.08] focus:border-white/25 focus-visible:ring-0 text-white"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-medium mt-1"
                  disabled={busy}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="su-name" className="text-xs text-muted-foreground">Display name</Label>
                  <Input
                    id="su-name" value={name} onChange={e => setName(e.target.value)}
                    placeholder="Cmdr. A. Reyes"
                    className="bg-white/[0.04] border-white/[0.08] focus:border-white/25 focus-visible:ring-0 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="su-role" className="text-xs text-muted-foreground">Role</Label>
                  <Select value={role} onValueChange={v => setRole(v as AppRole)}>
                    <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="operator">Emergency Operator</SelectItem>
                      <SelectItem value="field_officer">Field Officer</SelectItem>
                      <SelectItem value="warehouse">Warehouse Manager</SelectItem>
                      <SelectItem value="finance">Finance Officer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="su-email" className="text-xs text-muted-foreground">Email</Label>
                  <Input
                    id="su-email" type="email" required
                    value={email} onChange={e => setEmail(e.target.value)}
                    className="bg-white/[0.04] border-white/[0.08] focus:border-white/25 focus-visible:ring-0 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="su-pass" className="text-xs text-muted-foreground">Password</Label>
                  <Input
                    id="su-pass" type="password" required minLength={6}
                    value={password} onChange={e => setPassword(e.target.value)}
                    className="bg-white/[0.04] border-white/[0.08] focus:border-white/25 focus-visible:ring-0 text-white"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-medium mt-1"
                  disabled={busy}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </motion.div>
    </div>
  );
};

export default Auth;
