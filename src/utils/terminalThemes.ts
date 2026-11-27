import type { ITheme } from "@xterm/xterm";
import type { AppConfig, TerminalThemeId } from "../types";

export interface TerminalThemePreset {
  id: Exclude<TerminalThemeId, "custom">;
  label: string;
  theme: ITheme;
}

export const TERMINAL_THEME_PRESETS: TerminalThemePreset[] = [
  {
    id: "dark",
    label: "Dark (Zinc)",
    theme: {
      background: "#09090b",
      foreground: "#e4e4e7",
      cursor: "#818cf8",
      selectionBackground: "rgba(99, 102, 241, 0.35)",
      black: "#18181b",
      red: "#f87171",
      green: "#4ade80",
      yellow: "#facc15",
      blue: "#60a5fa",
      magenta: "#c084fc",
      cyan: "#22d3ee",
      white: "#e4e4e7",
    },
  },
  {
    id: "light",
    label: "Light",
    theme: {
      background: "#ffffff",
      foreground: "#18181b",
      cursor: "#4f46e5",
      selectionBackground: "rgba(79, 70, 229, 0.22)",
      black: "#18181b",
      red: "#dc2626",
      green: "#16a34a",
      yellow: "#ca8a04",
      blue: "#2563eb",
      magenta: "#9333ea",
      cyan: "#0891b2",
      white: "#f4f4f5",
    },
  },
  {
    id: "dracula",
    label: "Dracula",
    theme: {
      background: "#282a36",
      foreground: "#f8f8f2",
      cursor: "#f8f8f2",
      selectionBackground: "rgba(68, 71, 90, 0.7)",
      black: "#21222c",
      red: "#ff5555",
      green: "#50fa7b",
      yellow: "#f1fa8c",
      blue: "#bd93f9",
      magenta: "#ff79c6",
      cyan: "#8be9fd",
      white: "#f8f8f2",
    },
  },
  {
    id: "monokai",
    label: "Monokai",
    theme: {
      background: "#272822",
      foreground: "#f8f8f2",
      cursor: "#f8f8f0",
      selectionBackground: "rgba(73, 72, 62, 0.75)",
      black: "#272822",
      red: "#f92672",
      green: "#a6e22e",
      yellow: "#f4bf75",
      blue: "#66d9ef",
      magenta: "#ae81ff",
      cyan: "#a1efe4",
      white: "#f8f8f2",
    },
  },
  {
    id: "nord",
    label: "Nord",
    theme: {
      background: "#2e3440",
      foreground: "#d8dee9",
      cursor: "#88c0d0",
      selectionBackground: "rgba(76, 86, 106, 0.6)",
      black: "#3b4252",
      red: "#bf616a",
      green: "#a3be8c",
      yellow: "#ebcb8b",
      blue: "#81a1c1",
      magenta: "#b48ead",
      cyan: "#88c0d0",
      white: "#e5e9f0",
    },
  },
  {
    id: "solarized_dark",
    label: "Solarized Dark",
    theme: {
      background: "#002b36",
      foreground: "#839496",
      cursor: "#93a1a1",
      selectionBackground: "rgba(7, 54, 66, 0.8)",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#eee8d5",
    },
  },
  {
    id: "solarized_light",
    label: "Solarized Light",
    theme: {
      background: "#fdf6e3",
      foreground: "#657b83",
      cursor: "#586e75",
      selectionBackground: "rgba(238, 232, 213, 0.85)",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#eee8d5",
    },
  },
  {
    id: "gruvbox_dark",
    label: "Gruvbox Dark",
    theme: {
      background: "#282828",
      foreground: "#ebdbb2",
      cursor: "#fe8019",
      selectionBackground: "rgba(80, 73, 69, 0.7)",
      black: "#282828",
      red: "#cc241d",
      green: "#98971a",
      yellow: "#d79921",
      blue: "#458588",
      magenta: "#b16286",
      cyan: "#689d6a",
      white: "#a89984",
    },
  },
  {
    id: "tokyo_night",
    label: "Tokyo Night",
    theme: {
      background: "#1a1b26",
      foreground: "#c0caf5",
      cursor: "#7aa2f7",
      selectionBackground: "rgba(51, 70, 124, 0.65)",
      black: "#15161e",
      red: "#f7768e",
      green: "#9ece6a",
      yellow: "#e0af68",
      blue: "#7aa2f7",
      magenta: "#bb9af7",
      cyan: "#7dcfff",
      white: "#a9b1d6",
    },
  },
  {
    id: "retro_green",
    label: "Retro Green",
    theme: {
      background: "#050b05",
      foreground: "#33ff66",
      cursor: "#33ff66",
      selectionBackground: "rgba(51, 255, 102, 0.25)",
      black: "#0a140a",
      red: "#ff5c5c",
      green: "#33ff66",
      yellow: "#d4ff33",
      blue: "#33ccff",
      magenta: "#cc66ff",
      cyan: "#33ffcc",
      white: "#b8ffd0",
    },
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeHex(value: string | undefined, fallback: string): string {
  if (value && HEX_COLOR_RE.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function isLightHex(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

export function resolveTerminalTheme(
  config: Pick<
    AppConfig,
    "terminal_theme" | "terminal_bg_color" | "terminal_fg_color" | "terminal_cursor_color"
  >
): ITheme {
  if (config.terminal_theme === "custom") {
    const background = sanitizeHex(config.terminal_bg_color, "#09090b");
    const foreground = sanitizeHex(config.terminal_fg_color, "#e4e4e7");
    const cursor = sanitizeHex(config.terminal_cursor_color, "#818cf8");
    const base = isLightHex(background)
      ? TERMINAL_THEME_PRESETS[1].theme
      : TERMINAL_THEME_PRESETS[0].theme;
    return {
      ...base,
      background,
      foreground,
      cursor,
    };
  }

  const preset = TERMINAL_THEME_PRESETS.find((p) => p.id === config.terminal_theme);
  return preset ? preset.theme : TERMINAL_THEME_PRESETS[0].theme;
}
