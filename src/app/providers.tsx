'use client';

import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { Toaster } from '@/components/ui/toaster';
import { AppProvider } from '@/context/AppContext';
import '@/index.css';

const queryClient = new QueryClient();

export function RootLayoutContent({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppProvider>
          <Toaster />
          <Sonner />
          {children}
        </AppProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
