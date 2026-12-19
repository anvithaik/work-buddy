import { RequireRole } from "@/components/auth/guards";

// /messages — chats need a logged-in normal account (customers AND workers;
// every worker also has the "customer" role). Admins have no chats.
export default function MessagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RequireRole role="customer">{children}</RequireRole>;
}
