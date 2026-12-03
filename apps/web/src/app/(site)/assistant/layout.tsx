import { RequireRole } from "@/components/auth/guards";

// /assistant — AI features only for logged-in users (your decision).
// Every normal account has the "customer" role (workers too); admins don't use it.
export default function AssistantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RequireRole role="customer">{children}</RequireRole>;
}
