import { existsSync, readFileSync } from "node:fs";
import { unified } from "@astrojs/markdown-remark";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import { OWNER, SITE_URL } from "./src/data/site.ts";
import { remarkPortal } from "./src/markdown/portal.ts";

const generated = new URL("./src/generated/redirects.json", import.meta.url);
const redirects = existsSync(generated) ? (JSON.parse(readFileSync(generated, "utf8")) as Record<string, string>) : {};

export default defineConfig({
  site: SITE_URL,
  trailingSlash: "always",
  devToolbar: { enabled: false },
  prefetch: false,
  redirects,
  markdown: {
    processor: unified({ remarkPlugins: [remarkPortal], smartypants: false }),
  },
  integrations: [
    starlight({
      title: OWNER,
      defaultLocale: "root",
      locales: {
        root: { label: "English", lang: "en" },
        es: { label: "Español", lang: "es" },
      },
      favicon: "/favicon.svg",
      credits: false,
      disable404Route: true,
      customCss: [
        "@fontsource-variable/geist",
        "@fontsource-variable/geist-mono",
        "./src/styles/theme.css",
        "./src/styles/layout.css",
        "./src/styles/content.css",
        "./src/styles/app.css",
      ],
      components: {
        Footer: "./src/components/Footer.astro",
        Head: "./src/components/Head.astro",
        Header: "./src/components/Header.astro",
        MobileMenuFooter: "./src/components/MobileMenuFooter.astro",
        PageTitle: "./src/components/PageTitle.astro",
        Sidebar: "./src/components/Sidebar.astro",
        SkipLink: "./src/components/Backdrop.astro",
      },
      routeMiddleware: "./src/route-data.ts",
      expressiveCode: {
        themes: ["github-dark-default", "github-light-default"],
        styleOverrides: {
          borderRadius: "10px",
          codeBackground: ({ theme }) => (theme.type === "dark" ? "#2a2528" : "#f7f3f1"),
          frames: {
            editorActiveTabBackground: ({ theme }) => (theme.type === "dark" ? "#2a2528" : "#f7f3f1"),
            editorTabBarBackground: ({ theme }) => (theme.type === "dark" ? "#312b2e" : "#e4ddda"),
            terminalBackground: ({ theme }) => (theme.type === "dark" ? "#2a2528" : "#f7f3f1"),
            terminalTitlebarBackground: ({ theme }) => (theme.type === "dark" ? "#312b2e" : "#e4ddda"),
          },
          borderColor: "var(--border)",
          codeFontFamily: "var(--__sl-font-mono)",
          uiFontFamily: "var(--__sl-font)",
        },
      },
    }),
  ],
});
