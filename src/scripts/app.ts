import type { InstallPromptEvent } from "../../types/app.ts";

const standalone = (): boolean =>
  matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const iosSafari = (): boolean => {
  const agent = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  return ios && /Safari\//.test(agent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(agent);
};

const show = (visible: boolean): void => {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-install]")) button.hidden = !visible;
  if (!visible) for (const hint of document.querySelectorAll<HTMLElement>("[data-install-hint]")) hint.hidden = true;
};

let prompt: InstallPromptEvent | undefined;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  if (standalone()) return;
  prompt = event as InstallPromptEvent;
  show(true);
});

window.addEventListener("appinstalled", () => {
  prompt = undefined;
  show(false);
});

if (iosSafari() && !standalone()) show(true);

document.addEventListener("click", async (event) => {
  const target = event.target as Element;
  if (target.closest("[data-back]")) history.back();
  const button = target.closest("[data-install]");
  if (!button) return;
  if (prompt) {
    const pending = prompt;
    prompt = undefined;
    await pending.prompt();
    await pending.userChoice;
    show(false);
    return;
  }
  const hint = button.parentElement?.querySelector<HTMLElement>("[data-install-hint]");
  if (hint) hint.hidden = !hint.hidden;
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const register = async (): Promise<void> => {
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    const { active } = await navigator.serviceWorker.ready;
    const loaded = performance.getEntriesByType("resource").map((entry) => entry.name);
    active?.postMessage({ remember: [location.pathname, ...loaded] });
  };
  if (document.readyState === "complete") void register();
  else window.addEventListener("load", () => void register());
}
