export type Language = "en" | "es";

export type Localized = Record<Language, string>;

export interface ThemeColors {
  accent: string;
  accentSoft: string;
  highlight: string;
  warm: string;
}

export interface Theme {
  light: ThemeColors;
  dark: ThemeColors;
  gradient: [string, string, string];
}

export type NavItem = string | NavGroup;

export interface NavGroup {
  label: Localized;
  icon?: string;
  page?: string;
  items: NavItem[];
}

/** Content of `docs/docs.json` in a product repository. */
export interface ProductConfig {
  slug: string;
  title: string;
  summary: Localized;
  package?: string;
  versionFile?: string;
  brand: { mark: string };
  theme: Theme;
  nav: NavItem[];
  redirects?: Record<string, string>;
}

export interface Action {
  label: string;
  page: string;
  primary?: boolean;
}

export interface Hero {
  eyebrow: string;
  title: string;
  highlight: string;
  lead: string;
}

export interface Fact {
  value: string;
  label: string;
}

export interface FrontMatter {
  title: string;
  description: string;
  nav?: string;
  hero?: Hero;
  actions?: Action[];
  facts?: Fact[];
  badge?: "pro" | "free";
  since?: string;
}

/** One entry of `products.json`. */
export interface ProductSource {
  repo: string;
  versions: string[];
  /** Group of the home page. */
  group?: string;
  /** Command that installs the current version. */
  install?: string;
}
