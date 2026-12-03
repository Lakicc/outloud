import { useColorScheme } from "react-native";
import { usePrefs } from "./prefs";

/** Same palette as the web app (app/globals.css). */
const light = {
  dark: false,
  surface: "#f4f5f9",
  card: "#ffffff",
  cardSoft: "rgba(255,255,255,0.9)",
  cardFaint: "rgba(255,255,255,0.8)",
  ink: "#0c0d12",
  inkSoft: "rgba(12,13,18,0.8)",
  inkDim: "rgba(12,13,18,0.65)",
  muted: "#6a6d7a",
  faint: "#868996",
  line: "#e4e6ee",
  edge: "rgba(12,13,18,0.07)",
  hover: "rgba(12,13,18,0.05)",
  brand: "#1b3df2",
  brandSoft: "rgba(27,61,242,0.45)",
  brandTint: "#e8ecff",
  brandInk: "#1b3df2",
  toast: "#0c0d12",
  toastInk: "#ffffff",
  toastButton: "rgba(255,255,255,0.15)",
  tileHigh: "#fdebe6",
  tileLow: "#eef0f4",
  alert: "#c2452a",
  high: "#e8694a",
  thumb: "#ffffff",
};

export type Colors = typeof light;

const dark: Colors = {
  dark: true,
  surface: "#0f1014",
  card: "#1a1b23",
  cardSoft: "rgba(26,27,35,0.9)",
  cardFaint: "rgba(26,27,35,0.8)",
  ink: "#ecedf3",
  inkSoft: "rgba(236,237,243,0.8)",
  inkDim: "rgba(236,237,243,0.65)",
  muted: "#a0a3b1",
  faint: "#7b7e8d",
  line: "#2a2c36",
  edge: "rgba(255,255,255,0.09)",
  hover: "rgba(255,255,255,0.07)",
  brand: "#5b72ff",
  brandSoft: "rgba(91,114,255,0.45)",
  brandTint: "#1c2352",
  brandInk: "#9eacff",
  toast: "#ecedf3",
  toastInk: "#0c0d12",
  toastButton: "rgba(12,13,18,0.12)",
  tileHigh: "#3a1f19",
  tileLow: "#23252d",
  alert: "#ff8a6b",
  high: "#e8694a",
  thumb: "#1a1b23",
};

/** Geist, the web app's typeface. Each weight is its own family on a phone. */
export const font = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
};

export type Weight = keyof typeof font;

export function useColors(): Colors {
  const { theme } = usePrefs();
  const system = useColorScheme();
  const scheme = theme === "system" ? system : theme;
  return scheme === "dark" ? dark : light;
}
