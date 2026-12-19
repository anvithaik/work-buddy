import Link from "next/link";
import { Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

// Brand mark: indigo gradient tile with a white wrench + the name.
// light = for dark backgrounds (footer).
// compact = top bars: on phones only the tile shows (the name needs too much width).
export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" aria-label="Work Buddy" className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight">
      <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-indigo to-brand-ink-light shadow-md shadow-brand-indigo/30">
        <Wrench className="size-4.5 text-white" />
      </span>
      <span className={cn(light ? "text-white" : "text-foreground", compact && "hidden sm:inline")}>
        Work<span className={light ? "text-brand-coral" : "text-brand-indigo"}>Buddy</span>
      </span>
    </Link>
  );
}
