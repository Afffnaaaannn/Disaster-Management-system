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
  const { refreshSession } = useApp();

  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [name, setName]         = useState("");
  const [role, setRole]         = useState<AppRole>("operator");
  const [busy, setBusy]         = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.auth.signIn({ email, password });
      await refreshSession();
      toast.success("Welcome back, commander.");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Sign in failed';
      toast.error("Sign in failed", { description: message });
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.auth.signUp({
        email,
        password,
        display_name: name || email.split("@")[0],
        role
      });
      await refreshSession();
      toast.success("Account created. You're in.");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Sign up failed';
      toast.error("Sign up failed", { description: message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative grid place-items-center bg-background p-4 overflow-hidden">

      {/* Background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" />

      {/* Glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-md relative z-10"
      >
        <div className="rounded-xl border border-white/10 bg-white/[0.05] backdrop-blur-md p-6 space-y-6 shadow-2xl">

          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10">
              <div className="absolute inset-0 rounded-md bg-red-600/40 blur-md" />
              <div className="relative h-10 w-10 rounded-md bg-gradient-to-br from-red-600 to-rose-700 grid place-items-center shadow-lg">
                <ShieldAlert className="h-5 w-5 text-white" />
              </div>
            </div>

            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Alert Center
              </h1>
              <p className="text-[10px] uppercase tracking-widest font-mono text-gray-400">
                Authorized access only
              </p>
            </div>
          </div>

          <Tabs defaultValue="signin">

            <TabsList className="grid grid-cols-2 w-full bg-neutral-900/80 border border-white/[0.1]">
              <TabsTrigger value="signin" className="data-[state=active]:bg-white/[0.1] text-gray-300 data-[state=active]:text-white">
                Sign in
              </TabsTrigger>
              <TabsTrigger value="signup" className="data-[state=active]:bg-white/[0.1] text-gray-300 data-[state=active]:text-white">
                Sign up
              </TabsTrigger>
            </TabsList>

            {/* SIGN IN */}
            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4 pt-3">

                <div className="space-y-1.5">
                  <Label className="!text-base !font-bold !text-white" style={{ color: 'white' }}>Email</Label>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="bg-white/[0.06] border-white/[0.15] text-white placeholder:text-gray-400 focus:border-white/30 focus:ring-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="!text-base !font-bold !text-white" style={{ color: 'white' }}>Password</Label>
                  <Input
                    type="password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="bg-white/[0.06] border-white/[0.15] text-white placeholder:text-gray-400 focus:border-white/30 focus:ring-0"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-medium mt-2"
                  disabled={busy}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
                </Button>
              </form>
            </TabsContent>

            {/* SIGN UP */}
            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4 pt-3">

                <div className="space-y-1.5">
                  <Label className="!text-base !font-bold !text-white" style={{ color: 'white' }}>Display name</Label>
                  <Input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Cmdr. A. Reyes"
                    className="bg-white/[0.06] border-white/[0.15] text-white placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="!text-base !font-bold !text-white" style={{ color: 'white' }}>Role</Label>
                  <Select value={role} onValueChange={v => setRole(v as AppRole)}>
                    <SelectTrigger className="bg-white/[0.06] border-white/[0.15] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="text-white">
                      <SelectItem value="admin" className="text-white">Admin</SelectItem>
                      <SelectItem value="operator" className="text-white">Emergency Operator</SelectItem>
                      <SelectItem value="field_officer" className="text-white">Field Officer</SelectItem>
                      <SelectItem value="warehouse" className="text-white">Warehouse Manager</SelectItem>
                      <SelectItem value="finance" className="text-white">Finance Officer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="!text-base !font-bold !text-white" style={{ color: 'white' }}>Email</Label>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="bg-white/[0.06] border-white/[0.15] text-white placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="!text-base !font-bold !text-white" style={{ color: 'white' }}>Password</Label>
                  <Input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="bg-white/[0.06] border-white/[0.15] text-white placeholder:text-gray-400"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-medium mt-2"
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