import type { IconName } from "./Icons";

export interface PageLink {
  href: string;
  label: string;
  icon: IconName;
}

/** The menu of the navigation bar, the same on every page, in the order someone uses the app. */
export const MENU: PageLink[] = [
  { href: "/profile", label: "My details", icon: "user" },
  { href: "/quick", label: "Quick resume", icon: "bolt" },
  { href: "/build", label: "Builder", icon: "steps" },
  { href: "/studio", label: "Workspace", icon: "layout" },
  { href: "/jobs", label: "Applications", icon: "briefcase" },
];
