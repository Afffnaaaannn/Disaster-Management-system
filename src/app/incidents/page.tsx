'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Incidents from '@/pages/Incidents';

export default function IncidentsPage() {
  return (
    <ProtectedRoute>
      <Incidents />
    </ProtectedRoute>
  );
}
