import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Hospital from "@/pages/Hospital";

export default function Page() {
  return (
    <ProtectedRoute>
      <Hospital />
    </ProtectedRoute>
  );
}
