import type { IconName } from "./Icons";

export interface SectionLink {
  /** "#id" of a section on the page; "#top" is the top of the page. */
  href: string;
  label: string;
  icon: IconName;
}

/** The sections of the home page, in order: listed in its side bar and in the small-screen menu. */
export const HOME_SECTIONS: SectionLink[] = [
  { href: "#top", label: "Home", icon: "home" },
  { href: "#how", label: "How it works", icon: "steps" },
  { href: "#templates", label: "Templates", icon: "grid" },
  { href: "#honesty", label: "Honest AI", icon: "check" },
  { href: "#faq", label: "FAQ", icon: "question" },
  { href: "#learn", label: "Guides", icon: "book" },
];

/** The sections of the "My details" page, in order. */
export const DETAILS_SECTIONS: SectionLink[] = [
  { href: "#top", label: "Overview", icon: "home" },
  { href: "#field", label: "Your field", icon: "target" },
  { href: "#about", label: "About you", icon: "user" },
  { href: "#skills", label: "Skills", icon: "bolt" },
  { href: "#experience", label: "Work experience", icon: "briefcase" },
  { href: "#education", label: "Education", icon: "cap" },
  { href: "#certifications", label: "Certifications", icon: "award" },
  { href: "#projects", label: "Projects", icon: "folder" },
  { href: "#preview", label: "Preview", icon: "eye" },
];

/** Pages that have a section bar, by address. */
export const SECTIONS_BY_PAGE: Record<string, SectionLink[]> = {
  "/": HOME_SECTIONS,
  "/profile": DETAILS_SECTIONS,
};
