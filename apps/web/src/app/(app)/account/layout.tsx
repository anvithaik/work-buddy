import { RequireRole } from "@/components/auth/guards";

// /account — "My profile" for every logged-in user: normal accounts (customer,
// also workers) and the admin.
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole role={["customer", "admin"]}>{children}</RequireRole>;
}
