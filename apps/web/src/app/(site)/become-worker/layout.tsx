import { RequireRole } from "@/components/auth/guards";

// Only logged-in users (not admins) can open the worker application page.
export default function BecomeWorkerLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole role="customer">{children}</RequireRole>;
}
