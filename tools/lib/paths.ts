import type { Language } from "../../types/contract.ts";

export const languages: readonly Language[] = ["en", "es"];

/** Forward slashes, whatever the platform wrote. */
export function slashes(path: string): string {
  return path.replaceAll("\\", "/");
}

/** The route of a page after its version prefix: an `index` stands for its folder. */
export function route(id: string): string {
  return id === "index" ? "" : id.replace(/\/index$/, "");
}

/** Address of a page, such as `/es/kitsuform/guides/`. */
export function address(language: Language, prefix: string, id: string): string {
  const parts = [language === "en" ? "" : language, prefix, route(id)].filter(Boolean);
  return `/${parts.join("/")}/`;
}

/** Address of a file of `_assets` or `_examples`. */
export function fileAddress(prefix: string, path: string): string {
  return `/_files/${prefix}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
