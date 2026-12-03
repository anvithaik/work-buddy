import { RequireRole } from "@/components/auth/guards";

// Sending a request needs a logged-in normal account (not admin).
// Logged out → login page, then straight back here.
export default function RequestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RequireRole role="customer">{children}</RequireRole>;
}
