import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Deployments from "@/views/Deployments";

export default function Page() {
  return (
    <ProtectedRoute>
      <Deployments />
    </ProtectedRoute>
  );
}
