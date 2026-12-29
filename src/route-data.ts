import { defineRouteMiddleware, type StarlightRouteData } from "@astrojs/starlight/route-data";
import { menuOrder } from "../tools/lib/menu.ts";
import { address, languages } from "../tools/lib/paths.ts";
import { catalogueAddress } from "./data/home.ts";
import { current, type Current } from "./data/manifest.ts";
import { OWNER } from "./data/site.ts";
import { languageOf, strings } from "./i18n.ts";

type Link = NonNullable<StarlightRouteData["pagination"]["prev"]>;

function pagination(route: StarlightRouteData, { version, page }: Current): StarlightRouteData["pagination"] {
  const language = languageOf(route.locale);
  const order = menuOrder(version.menu);
  const labels = new Map<string, string>();
  const collect = (nodes: typeof version.menu): void => {
    for (const node of nodes) {
      if (node.page) labels.set(node.page, node.label[language]);
      collect(node.items);
    }
  };
  collect(version.menu);
  const at = order.indexOf(page.page);
  const link = (id: string | undefined): Link | undefined =>
    id === undefined
      ? undefined
      : { type: "link", label: labels.get(id) ?? id, href: address(language, version.prefix, id), isCurrent: false, badge: undefined, attrs: {} };
  return { prev: at > 0 ? link(order[at - 1]) : undefined, next: at === -1 ? undefined : link(order[at + 1]) };
}

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const found = current(route.entry.data.portal);
  const language = languageOf(route.locale);
  const site = found ? found.product.title : `${OWNER} ${strings[language].tagline.toLowerCase()}`;
  const page = !found && route.entry.data.title === strings[language].homeHeading ? strings[language].homeTitle : route.entry.data.title;
  const title = page === site || page === strings[language].homeTitle ? page : `${page} | ${site}`;
  for (const tag of route.head) {
    if (tag.tag === "title") tag.content = title;
    if (tag.attrs?.["name"] === "viewport") tag.attrs["content"] = `${tag.attrs["content"]}, viewport-fit=cover`;
    if (tag.attrs?.["property"] === "og:title") tag.attrs["content"] = title;
  }
  if (context.url.pathname.replace(/\/$/, "") === "/404") {
    route.head = route.head.filter(({ attrs }) => attrs?.["rel"] !== "canonical" && attrs?.["rel"] !== "alternate" && attrs?.["property"] !== "og:url");
  }
  const path = context.url.pathname.replace(/\/?$/, "/");
  if (Object.values(catalogueAddress).includes(path)) {
    for (const { tag, attrs } of route.head) {
      const hreflang = attrs?.["hreflang"];
      const other = hreflang === "x-default" ? "en" : languages.find((item) => item === hreflang);
      if (tag === "link" && attrs && other) attrs["href"] = new URL(catalogueAddress[other], context.site).href;
    }
  }
  const image = new URL("/og.png", context.site).href;
  route.head.push({ tag: "meta", attrs: { property: "og:image", content: image }, content: "" });
  if (found) route.pagination = pagination(route, found);
});
