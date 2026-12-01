export type Theme = {
  key: string;
  label: string;
  surface: string;
  brand: string;
  section: "dark" | "light" | "accessibility";
};

export const THEMES: Theme[] = [
  {
    key: "skub",
    label: "Skub",
    surface: "#1c1e22",
    brand: "#be185d",
    section: "dark",
  },
  {
    key: "dracula",
    label: "Dracula",
    surface: "#282a36",
    brand: "#ff79c6",
    section: "dark",
  },
  {
    key: "acid",
    label: "Acid",
    surface: "#0d0d0d",
    brand: "#00ff41",
    section: "dark",
  },
  {
    key: "catppuccin",
    label: "Catppuccin",
    surface: "#eff1f5",
    brand: "#8839ef",
    section: "light",
  },
  {
    key: "solarized-light",
    label: "Solarized Light",
    surface: "#fdf6e3",
    brand: "#b58900",
    section: "light",
  },
  {
    key: "ember",
    label: "Ember",
    surface: "#ffffff",
    brand: "#b91c1c",
    section: "light",
  },
  {
    key: "high-contrast",
    label: "High Contrast",
    surface: "#000000",
    brand: "#ffffff",
    section: "accessibility",
  },
];

/** A stored key with no theme behind it (a retired theme) renders as skub. */
export function resolveTheme(stored: string | undefined): string {
  return THEMES.find((theme) => theme.key === stored)?.key ?? "skub";
}

export function getThemeSection(key: string): Theme["section"] {
  return THEMES.find((theme) => theme.key === key)?.section ?? "dark";
}
