import Link from "next/link";
import { Wrench } from "lucide-react";

// Brand mark: indigo gradient tile with a white wrench + the name.
// light = for dark backgrounds (footer).
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
      <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-indigo to-brand-ink-light shadow-md shadow-brand-indigo/30">
        <Wrench className="size-4.5 text-white" />
      </span>
      <span className={light ? "text-white" : "text-foreground"}>
        Work<span className={light ? "text-brand-coral" : "text-brand-indigo"}>Buddy</span>
      </span>
    </Link>
  );
}
