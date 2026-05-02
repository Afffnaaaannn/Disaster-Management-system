'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Resources from '@/views/Resources';

export default function ResourcesPage() {
  return (
    <ProtectedRoute>
      <Resources />
    </ProtectedRoute>
  );
}
