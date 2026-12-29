import type { Page } from "../../types/check.ts";
import type { Language, Localized, NavItem } from "../../types/contract.ts";
import type { MenuNode } from "../../types/manifest.ts";

/** Label of a page in the menu: its `nav` front matter, else its title. */
export function pageLabel(pages: Page[], language: Language, id: string): string {
  const data = pages.find((page) => page.language === language && page.id === id)?.data;
  return data?.nav ?? data?.title ?? id;
}

/** Turns the `nav` of `docs.json` into the menu tree, with every label in both languages. */
export function buildMenu(items: NavItem[], pages: Page[]): MenuNode[] {
  return items.map((item) => {
    if (typeof item === "string") {
      const label: Localized = { en: pageLabel(pages, "en", item), es: pageLabel(pages, "es", item) };
      return { label, page: item, items: [] };
    }
    return {
      label: item.label,
      ...(item.icon && { icon: item.icon }),
      ...(item.page && { page: item.page }),
      items: buildMenu(item.items ?? [], pages),
    };
  });
}

/** Page ids in the order a reader meets them in the menu. */
export function menuOrder(menu: MenuNode[]): string[] {
  return menu.flatMap((node) => [...(node.page ? [node.page] : []), ...menuOrder(node.items)]);
}

/** Whether a node, or anything under it, is the given page. */
export function holds(node: MenuNode, page: string): boolean {
  return node.page === page || node.items.some((child) => holds(child, page));
}
