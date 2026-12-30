/** One choice of a listbox. */
export interface ListboxOption {
  value: string;
  label: string;
  /** Address of the mark shown beside the label. */
  image: string;
}

/** A listbox already on the page. It fires `change` on its element when the reader chooses another option. */
export interface Listbox {
  element: HTMLElement;
  value: string;
}
