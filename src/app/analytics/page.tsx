import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Analytics from "@/views/Analytics";

export default function Page() {
  return (
    <ProtectedRoute>
      <Analytics />
    </ProtectedRoute>
  );
}
