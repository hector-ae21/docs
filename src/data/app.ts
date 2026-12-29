import type { AppIcon, AppManifest } from "../../types/app.ts";
import type { Language } from "../../types/contract.ts";
import { strings } from "../i18n.ts";
import { manifest } from "./manifest.ts";
import { SCREENSHOTS } from "./screenshots.ts";
import { OWNER } from "./site.ts";

export const PAGE_COLOR = { dark: "#242022", light: "#ece6e4" };

const icon = (size: number, purpose: "any" | "maskable" = "any"): AppIcon => ({
  src: `/app/icon-${purpose === "maskable" ? "maskable-" : ""}${size}.png`,
  sizes: `${size}x${size}`,
  type: "image/png",
  purpose,
});

export function appManifest(language: Language): AppManifest {
  const home = language === "es" ? "/es/" : "/";
  const text = strings[language];
  return {
    id: home,
    start_url: home,
    scope: "/",
    lang: language,
    name: `${OWNER} Docs`,
    short_name: "HA Docs",
    description: text.homeLead,
    display: "standalone",
    background_color: PAGE_COLOR.dark,
    theme_color: PAGE_COLOR.dark,
    icons: [icon(192), icon(512), icon(512, "maskable")],
    screenshots: SCREENSHOTS.map(({ form, width, height, scale }) => ({
      src: `/app/screenshot-${form}-${language}.png`,
      sizes: `${width * scale}x${height * scale}`,
      type: "image/png",
      form_factor: form,
      label: text.homeTitle,
    })),
    shortcuts: manifest.products.map((product) => ({
      name: product.title,
      description: product.summary[language],
      url: `${home}${product.slug}/`,
      icons: [icon(192)],
    })),
  };
}
