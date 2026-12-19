import { RequireRole } from "@/components/auth/guards";

// Every page under /admin is only for logged-in users with the "admin" role.
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RequireRole role="admin">{children}</RequireRole>;
}
