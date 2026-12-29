export interface AppIcon {
  src: string;
  sizes: string;
  type: "image/png";
  purpose?: "any" | "maskable";
}

export interface AppScreenshot {
  src: string;
  sizes: string;
  type: "image/png";
  form_factor: "wide" | "narrow";
  label: string;
}

export interface AppShortcut {
  name: string;
  description: string;
  url: string;
  icons: AppIcon[];
}

/** The web app manifest of one language. */
export interface AppManifest {
  id: string;
  start_url: string;
  scope: string;
  lang: string;
  name: string;
  short_name: string;
  description: string;
  display: "standalone";
  background_color: string;
  theme_color: string;
  icons: AppIcon[];
  screenshots: AppScreenshot[];
  shortcuts: AppShortcut[];
}

/** The event Chromium fires when the site can be installed. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
