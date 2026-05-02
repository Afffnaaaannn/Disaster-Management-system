'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Finance from '@/views/Finance';

export default function FinancePage() {
  return (
    <ProtectedRoute>
      <Finance />
    </ProtectedRoute>
  );
}
