const root = document.documentElement;
const key = "starlight-theme";
const system = matchMedia("(prefers-color-scheme: light)");

function stored(): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function sync(): void {
  for (const toggle of document.querySelectorAll("[data-theme-toggle]")) {
    toggle.setAttribute("aria-pressed", String(root.dataset["theme"] === "dark"));
  }
}

for (const toggle of document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")) {
  toggle.addEventListener("click", () => {
    const next = root.dataset["theme"] === "dark" ? "light" : "dark";
    root.dataset["theme"] = next;
    try {
      localStorage.setItem(key, next);
    } catch {
      root.dataset["theme"] = next;
    }
    sync();
  });
  toggle.hidden = false;
}

system.addEventListener("change", () => {
  if (stored()) return;
  root.dataset["theme"] = system.matches ? "light" : "dark";
  sync();
});
sync();
