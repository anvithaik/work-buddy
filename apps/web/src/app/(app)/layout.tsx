import { AppShell } from "@/components/app-shell/app-shell";

// "(app)" is a route group (not part of the URL) for the logged-in panels:
// /dashboard, /worker, /admin, /messages, /assistant, /become-worker.
// They share the sidebar layout instead of the public navbar + footer.
// Each folder's own layout.tsx still checks the user's role.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
