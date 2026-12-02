import { NAV_SECTIONS } from "@/constants/navigation";
import { ROUTES } from "@/constants/site";
import type { BreadcrumbItem, NavItem } from "@/types/navigation";

function flattenItems(items: NavItem[]): NavItem[] {
  const flat: NavItem[] = [];
  for (const item of items) {
    flat.push(item);
    if (item.children?.length) {
      flat.push(...flattenItems(item.children));
    }
  }
  return flat;
}

const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => flattenItems(section.items));

export function isActivePath(pathname: string, href: string, exact = false): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Finds the most specific nav item that matches the current path. */
export function findNavItem(pathname: string): NavItem | undefined {
  const matches = NAV_ITEMS.filter((item) => isActivePath(pathname, item.href, item.href === "/properties" && !item.children));
  // Prefer child items over parent container when href matches
  return matches.sort((a, b) => {
    if (b.href.length !== a.href.length) return b.href.length - a.href.length;
    return (a.children ? 1 : 0) - (b.children ? 1 : 0);
  })[0];
}

function toTitle(segment: string): string {
  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Builds breadcrumbs from the URL, using nav labels where available. */
export function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: BreadcrumbItem[] = [{ label: "Admin", href: ROUTES.dashboard }];

  segments.forEach((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`;
    const parent = NAV_ITEMS.find((item) => item.href === href && Boolean(item.children?.length));
    const leaf = NAV_ITEMS.find((item) => item.href === href && !item.children?.length);

    if (parent && leaf && index === segments.length - 1) {
      crumbs.push({ label: parent.label, href: parent.href });
      crumbs.push({ label: leaf.label });
    } else if (parent) {
      crumbs.push({ label: parent.label, href: parent.href });
    } else {
      crumbs.push({ label: leaf?.label ?? toTitle(segment), href });
    }
  });

  // The final crumb represents the current page and is not a link.
  return crumbs.map((crumb, index) => (index === crumbs.length - 1 ? { label: crumb.label } : crumb));
}

export function getPageTitle(pathname: string): string {
  if (pathname === "/properties") return "Manage Properties";
  return findNavItem(pathname)?.label ?? "Dashboard";
}
