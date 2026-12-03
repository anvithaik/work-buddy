import { RequireRole } from "@/components/auth/guards";

// Every page under /worker is only for logged-in users with the "worker" role.
export default function WorkerLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole role="worker">{children}</RequireRole>;
}
