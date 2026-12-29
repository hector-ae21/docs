for (const button of document.querySelectorAll<HTMLButtonElement>("[data-twist]")) {
  button.addEventListener("click", () => {
    const list = document.getElementById(button.getAttribute("aria-controls")!)?.parentElement;
    if (!list) return;
    const open = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(open));
    button.closest(".row")?.classList.toggle("branch", open);
    list.hidden = !open;
  });
}
