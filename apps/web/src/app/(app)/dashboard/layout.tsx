import { RequireRole } from "@/components/auth/guards";

// /dashboard — the ONE common dashboard every user lands on after login.
// Every normal account has the "customer" role (admins have their own /admin).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole role="customer">{children}</RequireRole>;
}
