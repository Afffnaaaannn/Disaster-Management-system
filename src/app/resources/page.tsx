'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Resources from '@/pages/Resources';

export default function ResourcesPage() {
  return (
    <ProtectedRoute>
      <Resources />
    </ProtectedRoute>
  );
}
