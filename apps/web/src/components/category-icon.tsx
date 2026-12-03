import {
  AirVent,
  Bug,
  Camera,
  Car,
  CircleEllipsis,
  Droplets,
  Fan,
  Hammer,
  House,
  Laptop,
  Leaf,
  Paintbrush,
  Scissors,
  Shirt,
  Sparkles,
  Truck,
  UtensilsCrossed,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CategoryIconName } from "@workbuddy/shared";

// The database stores the Lucide icon NAME ("Zap"); this turns it into the icon.
// The admin picks from exactly this list (CATEGORY_ICONS in @workbuddy/shared) —
// TypeScript fails the build if a name in that list has no icon here.
export const CATEGORY_ICON_MAP: Record<CategoryIconName, LucideIcon> = {
  Zap,
  Droplets,
  Hammer,
  Paintbrush,
  Wrench,
  AirVent,
  Sparkles,
  WashingMachine,
  CircleEllipsis,
  Car,
  Scissors,
  Truck,
  Leaf,
  Camera,
  Laptop,
  Shirt,
  Fan,
  Bug,
  UtensilsCrossed,
  House,
};

// Unknown name → a wrench, so a category never breaks the page.
export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICON_MAP[name as CategoryIconName] ?? Wrench;
  return <Icon className={className} />;
}
