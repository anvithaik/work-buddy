import { LanguageToggle } from "./language-toggle";
import { LiveIcons } from "./live-icons";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { UserMenu } from "./user-menu";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
          <NavLinks />
          <LanguageToggle />
          <LiveIcons />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
