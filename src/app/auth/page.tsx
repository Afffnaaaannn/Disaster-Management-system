'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';
import { useApp } from '@/context/AppContext';

type AppRole = 'admin' | 'operator' | 'field_officer' | 'warehouse' | 'finance';

export default function AuthPage() {
  const router = useRouter();
  const { refreshSession } = useApp();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [name, setName]         = useState('');
  const [role, setRole]         = useState<AppRole>('operator');
  const [busy, setBusy]         = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.auth.signIn({ email, password });
      await refreshSession();
      toast.success('Welcome back, commander.');
      router.push('/dashboard');
    } catch (err: any) {
      toast.error('Sign in failed', { description: err.message });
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
        display_name: name || email.split('@')[0],
        role,
      });
      await refreshSession();
      toast.success("Account created. You're in.");
      router.push('/dashboard');
    } catch (err: any) {
      toast.error('Sign up failed', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-background p-4">
      <div className="w-full max-w-md panel p-6 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-md gradient-primary grid place-items-center">
            <ShieldAlert className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">SENTINEL Command</h1>
            <p className="text-[10px] uppercase tracking-widest font-mono text-muted-foreground">
              Authorized access only
            </p>
          </div>
        </div>

        <Tabs defaultValue="signin">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <form onSubmit={handleSignIn} className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="si-email" className="text-xs">Email</Label>
                <Input id="si-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} className="bg-panel-elevated" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="si-pass" className="text-xs">Password</Label>
                <Input id="si-pass" type="password" required value={password} onChange={e => setPassword(e.target.value)} className="bg-panel-elevated" />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={handleSignUp} className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="su-name" className="text-xs">Display name</Label>
                <Input id="su-name" value={name} onChange={e => setName(e.target.value)} placeholder="Cmdr. A. Reyes" className="bg-panel-elevated" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="su-role" className="text-xs">Role</Label>
                <Select value={role} onValueChange={v => setRole(v as AppRole)}>
                  <SelectTrigger className="bg-panel-elevated"><SelectValue /></SelectTrigger>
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
                <Label htmlFor="su-email" className="text-xs">Email</Label>
                <Input id="su-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} className="bg-panel-elevated" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="su-pass" className="text-xs">Password</Label>
                <Input id="su-pass" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} className="bg-panel-elevated" />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create account'}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
