import { LanguageToggle } from "./language-toggle";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
