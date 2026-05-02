import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Deployments from "@/pages/Deployments";

export default function Page() {
  return (
    <ProtectedRoute>
      <Deployments />
    </ProtectedRoute>
  );
}
