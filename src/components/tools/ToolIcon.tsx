import {
  Car,
  Drill,
  Hammer,
  Package,
  Shovel,
  SprayCan,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/lib/categories";

const ICONS: Record<Category, LucideIcon> = {
  power_tools: Drill,
  hand_tools: Hammer,
  garden: Shovel,
  automotive: Car,
  cleaning: SprayCan,
  other: Package,
};

export function ToolIcon({
  category,
  className,
}: {
  category: Category;
  className?: string;
}) {
  const Icon = ICONS[category];
  return <Icon className={className} strokeWidth={1.5} aria-hidden />;
}
