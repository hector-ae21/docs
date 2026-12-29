const store = "docs-tab";

function chosen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(store) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function show(group: Element, title: string): boolean {
  const tabs = [...group.querySelectorAll<HTMLButtonElement>(":scope > .tab-list > [role=tab]")];
  if (!tabs.some((tab) => tab.dataset["tab"] === title)) return false;
  for (const tab of tabs) {
    const selected = tab.dataset["tab"] === title;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")!)!.hidden = !selected;
  }
  return true;
}

const groups = [...document.querySelectorAll("[data-tabs]")];

function select(title: string): void {
  for (const group of groups) show(group, title);
  try {
    localStorage.setItem(store, JSON.stringify([title, ...chosen().filter((other) => other !== title)].slice(0, 20)));
  } catch {
    return;
  }
}

for (const group of groups) {
  const tabs = [...group.querySelectorAll<HTMLButtonElement>(":scope > .tab-list > [role=tab]")];
  const first = tabs[0]?.dataset["tab"];
  if (!chosen().some((title) => show(group, title)) && first) show(group, first);
  tabs.forEach((tab, at) => {
    tab.addEventListener("click", () => select(tab.dataset["tab"]!));
    tab.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = tabs[(at + step + tabs.length) % tabs.length]!;
      next.focus();
      select(next.dataset["tab"]!);
    });
  });
}

for (const diagram of document.querySelectorAll("[data-switch]")) {
  const buttons = [...diagram.querySelectorAll<HTMLButtonElement>("[data-view]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      diagram.classList.toggle("show-code", button.dataset["view"] === "code");
    });
  }
}

const scrollable = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const region = target as HTMLElement;
    if (region.scrollWidth > region.clientWidth) region.tabIndex = 0;
    else region.removeAttribute("tabindex");
  }
});
for (const region of document.querySelectorAll(".sl-markdown-content :is(table, pre)")) scrollable.observe(region);
