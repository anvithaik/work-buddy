import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { AppUser } from "@/lib/types";

// "Anvitha I K" → "AI"
function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

// The user's photo (Google accounts) or their initials. Used in the account menu and the sidebar.
export function UserAvatar({ user, className }: { user: AppUser; className?: string }) {
  return (
    <Avatar className={className}>
      {user.photoUrl && <AvatarImage src={user.photoUrl} alt={user.name} />}
      <AvatarFallback className="bg-brand-indigo/10 text-brand-indigo">{initials(user.name)}</AvatarFallback>
    </Avatar>
  );
}
