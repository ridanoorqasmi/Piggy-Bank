"use client"

import {
  Award,
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Car,
  CircleEllipsis,
  Clapperboard,
  Coffee,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HandHeart,
  Heart,
  HeartPulse,
  Home,
  House,
  Landmark,
  Laptop,
  Leaf,
  type LucideIcon,
  Music,
  Palette,
  PawPrint,
  Percent,
  PiggyBank,
  Plane,
  Receipt,
  ReceiptText,
  Repeat,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sofa,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Undo2,
  Users,
  Utensils,
  Wallet,
  Wrench,
  BadgePercent,
} from "lucide-react"
import type { CategoryIconKey } from "@/constants/category-icons"
import { cn } from "@/lib/utils"

const ICONS: Record<CategoryIconKey, LucideIcon> = {
  receipt: Receipt,
  home: Home,
  cart: ShoppingCart,
  bus: Bus,
  utensils: Utensils,
  bag: ShoppingBag,
  sparkles: Sparkles,
  "heart-pulse": HeartPulse,
  graduation: GraduationCap,
  briefcase: Briefcase,
  clapperboard: Clapperboard,
  plane: Plane,
  users: Users,
  landmark: Landmark,
  ellipsis: CircleEllipsis,
  paw: PawPrint,
  gift: Gift,
  "hand-heart": HandHeart,
  repeat: Repeat,
  dumbbell: Dumbbell,
  sofa: Sofa,
  laptop: Laptop,
  shield: Shield,
  "receipt-text": ReceiptText,
  palette: Palette,
  wallet: Wallet,
  building: Building2,
  "trending-up": TrendingUp,
  house: House,
  piggy: PiggyBank,
  heart: Heart,
  undo: Undo2,
  "percent-badge": BadgePercent,
  banknote: Banknote,
  award: Award,
  book: BookOpen,
  tag: Tag,
  percent: Percent,
  coffee: Coffee,
  car: Car,
  baby: Baby,
  music: Music,
  gamepad: Gamepad2,
  leaf: Leaf,
  wrench: Wrench,
  phone: Smartphone,
  star: Star,
}

interface CategoryIconProps {
  icon: string
  color: string
  className?: string
  iconClassName?: string
}

export function CategoryIcon({
  icon,
  color,
  className,
  iconClassName,
}: CategoryIconProps) {
  const Icon = ICONS[icon as CategoryIconKey] ?? CircleEllipsis
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border border-border",
        className
      )}
      style={{ backgroundColor: `${color}22` }}
      aria-hidden
    >
      <Icon className={cn("size-4", iconClassName)} style={{ color }} />
    </span>
  )
}

export function getLucideCategoryIcon(icon: string): LucideIcon {
  return ICONS[icon as CategoryIconKey] ?? CircleEllipsis
}
