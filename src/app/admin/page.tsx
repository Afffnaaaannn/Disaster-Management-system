'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Admin from '@/pages/Admin';

export default function AdminPage() {
  return (
    <ProtectedRoute>
      <Admin />
    </ProtectedRoute>
  );
}
