import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Hospital from "@/views/Hospital";

export default function Page() {
  return (
    <ProtectedRoute>
      <Hospital />
    </ProtectedRoute>
  );
}
