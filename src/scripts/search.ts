import type { Pagefind } from "../../types/search.ts";
import { listbox } from "./listbox.ts";

const dialog = document.querySelector<HTMLDialogElement>("dialog[data-search]")!;
const openers = document.querySelectorAll<HTMLButtonElement>("[data-search-open]");
const input = dialog.querySelector("input")!;
const scope = listbox(dialog.querySelector<HTMLElement>("[data-listbox]")!);
const status = dialog.querySelector<HTMLElement>(".search-status")!;
const all = dialog.querySelector<HTMLButtonElement>(".search-all")!;
const list = dialog.querySelector<HTMLUListElement>(".search-results")!;
const text = JSON.parse(dialog.dataset["strings"]!) as Record<string, string>;

let engine: Promise<Pagefind> | undefined;
let request = 0;

function open(): void {
  if (dialog.open) return;
  dialog.showModal();
  input.focus();
  engine ??= import(/* @vite-ignore */ new URL("/pagefind/pagefind.js", location.origin).href) as Promise<Pagefind>;
  engine.catch(() => {
    status.textContent = text["searchUnavailable"]!;
  });
}

async function search(): Promise<void> {
  const id = ++request;
  const term = input.value.trim();
  const product = scope.value;
  if (!term) {
    list.replaceChildren();
    status.textContent = "";
    all.hidden = true;
    return;
  }
  const pagefind = await engine!;
  const response = await pagefind.debouncedSearch(term, { filters: product ? { product: [product] } : {} });
  if (!response || id !== request) return;
  const results = await Promise.all(response.results.slice(0, 20).map((result) => result.data()));
  if (id !== request) return;
  const count = response.results.length;
  status.textContent = count
    ? `${count} ${text[count === 1 ? "searchResult" : "searchResults"]}`
    : `${text["searchEmpty"]} "${term}"`;
  all.hidden = count > 0 || !product;
  list.replaceChildren(
    ...results.map(({ url, excerpt, meta }) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = url;
      const head = document.createElement("strong");
      head.textContent = meta.title;
      const label = document.createElement("small");
      label.textContent = meta.product ?? "";
      const summary = document.createElement("span");
      summary.innerHTML = excerpt;
      link.append(head, label, summary);
      item.append(link);
      return item;
    }),
  );
}

for (const opener of openers) {
  opener.hidden = false;
  opener.addEventListener("click", open);
}
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    open();
  }
});
dialog.querySelector("[data-search-close]")!.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
input.addEventListener("input", () => void search());
scope.element.addEventListener("change", () => void search());
all.addEventListener("click", () => {
  scope.value = "";
  void search();
  input.focus();
});
