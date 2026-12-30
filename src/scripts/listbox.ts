import type { Listbox } from "../../types/listbox.ts";

const TYPEAHEAD_PAUSE = 600;

/** Gives the markup of `Listbox.astro` the behaviour of the ARIA listbox pattern. */
export function listbox(element: HTMLElement): Listbox {
  const button = element.querySelector("button")!;
  const list = element.querySelector<HTMLElement>("[role=listbox]")!;
  const options = [...list.querySelectorAll<HTMLElement>("[role=option]")];
  let active = 0;
  let typed = "";
  let forget: ReturnType<typeof setTimeout> | undefined;

  const selected = (): number => Math.max(0, options.findIndex((option) => option.dataset["value"] === element.dataset["value"]));

  const move = (to: number): void => {
    active = Math.min(options.length - 1, Math.max(0, to));
    options.forEach((option, at) => option.classList.toggle("active", at === active));
    list.setAttribute("aria-activedescendant", options[active]!.id);
    options[active]!.scrollIntoView({ block: "nearest" });
  };

  const select = (value: string): void => {
    element.dataset["value"] = value;
    const chosen = options[selected()]!;
    for (const option of options) option.setAttribute("aria-selected", String(option === chosen));
    button.querySelector("[data-listbox-value]")!.textContent = chosen.querySelector("span")!.textContent;
    button.querySelector("img")!.src = chosen.querySelector("img")!.src;
  };

  const open = (): void => {
    list.hidden = false;
    button.setAttribute("aria-expanded", "true");
    list.focus({ preventScroll: true });
    move(selected());
  };

  const close = (refocus: boolean): void => {
    list.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (refocus) button.focus();
  };

  const choose = (at: number): void => {
    const value = options[at]!.dataset["value"]!;
    const changed = value !== element.dataset["value"];
    select(value);
    close(true);
    if (changed) element.dispatchEvent(new Event("change"));
  };

  const find = (key: string): void => {
    clearTimeout(forget);
    typed += key.toLowerCase();
    forget = setTimeout(() => (typed = ""), TYPEAHEAD_PAUSE);
    const repeated = [...typed].every((letter) => letter === typed[0]);
    const term = repeated ? typed[0]! : typed;
    const from = repeated ? active + 1 : active;
    for (let step = 0; step < options.length; step += 1) {
      const at = (from + step) % options.length;
      if (options[at]!.textContent!.trim().toLowerCase().startsWith(term)) {
        move(at);
        return;
      }
    }
  };

  button.addEventListener("click", () => (list.hidden ? open() : close(true)));
  button.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    open();
  });
  list.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Tab") {
      close(true);
      return;
    }
    if (event.key === "Escape") close(true);
    else if (event.key === "Enter" || (event.key === " " && !typed)) choose(active);
    else if (event.key === "ArrowDown") move(active + 1);
    else if (event.key === "ArrowUp") move(active - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(options.length - 1);
    else if (event.key.length === 1) find(event.key);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  options.forEach((option, at) => option.addEventListener("click", () => choose(at)));
  element.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !element.contains(event.relatedTarget as Node)) close(false);
  });
  document.addEventListener("click", (event) => {
    if (!list.hidden && !element.contains(event.target as Node)) close(false);
  });

  return {
    element,
    get value(): string {
      return element.dataset["value"]!;
    },
    set value(next: string) {
      select(next);
    },
  };
}
