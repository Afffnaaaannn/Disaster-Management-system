'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import Field from '@/views/Field';

export default function FieldPage() {
  return (
    <ProtectedRoute>
      <Field />
    </ProtectedRoute>
  );
}
