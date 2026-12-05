import {
  LayoutDashboard,
  Briefcase,
  Target,
  CalendarDays,
  Sun,
  Timer,
  Wallet,
  LayoutList,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  match?: (pathname: string) => boolean;
};

export const mainNav: NavItem[] = [
  {
    label: "My Day",
    href: "/day",
    icon: LayoutList,
    match: (pathname) => pathname === "/day",
  },
  {
    label: "Today",
    href: "/today",
    icon: Sun,
    match: (pathname) => pathname.startsWith("/today"),
  },
  {
    label: "Sessions",
    href: "/sessions",
    icon: Timer,
    match: (pathname) => pathname.startsWith("/sessions"),
  },
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    match: (pathname) => pathname === "/",
  },
  {
    label: "Office",
    href: "/office",
    icon: Briefcase,
    match: (pathname) => pathname.startsWith("/office"),
  },
  {
    label: "Personal",
    href: "/personal",
    icon: Target,
    match: (pathname) => pathname.startsWith("/personal"),
  },
  {
    label: "Finance",
    href: "/finance",
    icon: Wallet,
    match: (pathname) => pathname.startsWith("/finance"),
  },
  {
    label: "Monthly Progress",
    href: "/monthly",
    icon: CalendarDays,
    match: (pathname) => pathname.startsWith("/monthly"),
  },
];
