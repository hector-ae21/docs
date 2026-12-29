for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  const label = button.getAttribute("aria-label")!;
  let reset: ReturnType<typeof setTimeout> | undefined;
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset["copy"]!);
    } catch {
      return;
    }
    button.setAttribute("aria-label", button.dataset["copied"]!);
    button.dataset["done"] = "";
    clearTimeout(reset);
    reset = setTimeout(() => {
      button.setAttribute("aria-label", label);
      delete button.dataset["done"];
    }, 2000);
  });
}

const filter = document.querySelector<HTMLElement>("[data-filter]");

if (filter) {
  const input = filter.querySelector("input")!;
  const status = filter.querySelector<HTMLElement>("[role=status]")!;
  const empty = document.querySelector<HTMLElement>(".listing .empty")!;
  const plain = (value: string): string => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const apply = (): void => {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const group of document.querySelectorAll<HTMLElement>("[data-group]")) {
      let inGroup = 0;
      for (const card of group.querySelectorAll<HTMLElement>("[data-project]")) {
        card.hidden = !words.every((word) => plain(card.dataset["project"]!).includes(word));
        if (!card.hidden) inGroup += 1;
      }
      group.hidden = inGroup === 0;
      shown += inGroup;
    }
    empty.hidden = shown > 0;
    status.textContent = `${shown} ${filter.dataset[shown === 1 ? "one" : "many"]}`;
  };
  input.addEventListener("input", apply);
  filter.hidden = false;
  apply();
}
