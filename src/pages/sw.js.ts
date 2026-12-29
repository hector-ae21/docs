import { createHash } from "node:crypto";
import type { APIRoute } from "astro";
import type { Language } from "../../types/contract.ts";
import { PAGE_COLOR } from "../data/app.ts";
import { strings } from "../i18n.ts";
import worker from "../pwa/worker.js?raw";

const offline = (language: Language): string => {
  const text = strings[language];
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${PAGE_COLOR.dark}">
<title>${text.offlineTitle}</title>
<style>
  :root { color-scheme: dark; --page: ${PAGE_COLOR.dark}; --text: #e8e1e1; --muted: #b5abad; --action: #d02a3a; }
  :root[data-theme="light"] { color-scheme: light; --page: ${PAGE_COLOR.light}; --text: #2b2425; --muted: #5b5153; --action: #bd1a2a; }
  body { display: grid; place-content: center; justify-items: center; gap: 1rem; min-height: 100vh; min-height: 100dvh; margin: 0;
    padding: env(safe-area-inset-top) 1.5rem env(safe-area-inset-bottom); box-sizing: border-box; background: var(--page);
    color: var(--text); font-family: system-ui, sans-serif; text-align: center; }
  h1, p { margin: 0; }
  p { max-width: 28rem; color: var(--muted); }
  a { padding: 0.5rem 1.25rem; border-radius: 999px; background: var(--action); color: #fff; text-decoration: none; }
</style>
<script>
  try {
    const stored = localStorage.getItem("starlight-theme");
    document.documentElement.dataset.theme = stored || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.querySelector('meta[name="theme-color"]').content = document.documentElement.dataset.theme === "light" ? "${PAGE_COLOR.light}" : "${PAGE_COLOR.dark}";
  } catch {}
</script>
</head>
<body>
<h1>${text.offlineTitle}</h1>
<p>${text.offlineText}</p>
<a href="">${text.offlineRetry}</a>
<a href="${language === "es" ? "/es/" : "/"}">${text.notFoundAction}</a>
</body>
</html>`;
};

export const GET: APIRoute = () => {
  const pages = JSON.stringify({ en: offline("en"), es: offline("es") });
  const version = createHash("sha256").update(worker).update(pages).digest("hex").slice(0, 8);
  return new Response(`const VERSION = "${version}";\nconst OFFLINE = ${pages};\n${worker.replace(/^\/\* global .*\n/, "")}`, {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
};
