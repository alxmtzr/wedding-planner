import {
  Bed,
  Building2,
  Cake,
  Camera,
  Car,
  Circle,
  Flower2,
  Gem,
  Gift,
  Landmark,
  Mail,
  MoreHorizontal,
  Music,
  Plane,
  Scissors,
  Shirt,
  Sparkles,
  Tag,
  Utensils,
  Video,
  Wine,
} from "lucide-react";
import React from "react";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "building-2": Building2,
  utensils: Utensils,
  wine: Wine,
  cake: Cake,
  music: Music,
  camera: Camera,
  video: Video,
  "flower-2": Flower2,
  sparkles: Sparkles,
  shirt: Shirt,
  scissors: Scissors,
  gem: Gem,
  mail: Mail,
  landmark: Landmark,
  car: Car,
  bed: Bed,
  gift: Gift,
  plane: Plane,
  "more-horizontal": MoreHorizontal,
  tag: Tag,
  circle: Circle,
};

/** Icon keys available when creating or editing a category. */
export const ICON_KEYS = Object.keys(ICONS);

export function CategoryIcon({
  icon,
  className = "h-4 w-4",
}: {
  icon: string;
  className?: string;
}) {
  const Comp = ICONS[icon] ?? Tag;
  return <Comp className={className} />;
}
