export interface PagefindResult {
  data(): Promise<{ url: string; excerpt: string; meta: { title: string; product?: string } }>;
}

export interface Pagefind {
  debouncedSearch(
    term: string,
    options: { filters: { product?: string[] } },
  ): Promise<{ results: PagefindResult[] } | null>;
}
