import {
  AirVent,
  CircleEllipsis,
  Droplets,
  Hammer,
  Paintbrush,
  Sparkles,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

// The database stores the Lucide icon NAME ("Zap"); this turns it into the icon.
// Unknown name → a wrench, so a new category never breaks the page.
const ICONS: Record<string, LucideIcon> = {
  Zap,
  Droplets,
  Hammer,
  Paintbrush,
  Wrench,
  AirVent,
  Sparkles,
  WashingMachine,
  CircleEllipsis,
};

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICONS[name] ?? Wrench;
  return <Icon className={className} />;
}
