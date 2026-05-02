'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Approvals from '@/pages/Approvals';

export default function ApprovalsPage() {
  return (
    <ProtectedRoute>
      <Approvals />
    </ProtectedRoute>
  );
}
