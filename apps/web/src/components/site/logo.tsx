import Link from "next/link";
import { Wrench } from "lucide-react";

// Brand mark: navy tile with a cyan wrench + the name.
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-lg bg-brand-navy ring-1 ring-brand-cyan/40">
        <Wrench className="size-4 text-brand-cyan" />
      </span>
      <span className={light ? "text-white" : "text-brand-navy"}>
        Work<span className="text-brand-cyan-dark">Buddy</span>
      </span>
    </Link>
  );
}
