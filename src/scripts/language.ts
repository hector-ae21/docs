document.addEventListener("click", (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>("[data-language]");
  if (!link) return;
  try {
    localStorage.setItem("docs-language", link.dataset["language"]!);
  } catch {
    return;
  }
  link.href = link.pathname + location.search + location.hash;
});
