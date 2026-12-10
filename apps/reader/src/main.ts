import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import catalog from "../../../docs/app/ux/TEXTOS.md?raw";
import "../../../docs/app/ux/tokens.css";
import type { ImportText } from "./library/import-android";
import "./style.css";

const themes = [
  { id: "dia", label: "pal.day", dark: false },
  { id: "tarde", label: "pal.afternoon", dark: false },
  { id: "noite", label: "pal.night", dark: true },
  { id: "meia", label: "pal.midnight", dark: true },
] as const;

type Theme = (typeof themes)[number];
type TextKey = Theme["label"] | "app.name" | "pal.title" | ImportText;

const language = navigator.language.toLowerCase().startsWith("en") ? "en" : "pt-BR";
const texts = new Map<string, string>();
for (const match of catalog.matchAll(/^\| `([\w.]+)` \| ([^|]+) \| ([^|]+) \|/gm)) {
  const [, key, portuguese, english] = match;
  if (key && portuguese && english) {
    texts.set(key, (language === "en" ? english : portuguese).trim());
  }
}

function text(key: TextKey): string {
  const value = texts.get(key);
  if (!value) throw new Error(`Missing catalog entry: ${key}`);
  return value;
}

function element(selector: string): Element {
  const value = document.querySelector(selector);
  if (!value) throw new Error(`Missing element: ${selector}`);
  return value;
}

const root = document.documentElement;
const preferenceKey = "pagepace.theme";

function applyTheme(theme: Theme) {
  root.className = `t-${theme.id}`;
  root.style.colorScheme = theme.dark ? "dark" : "light";
  void SystemBars.setStyle({ style: theme.dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
}

root.lang = language;
document.title = text("app.name");
const title = document.createElement("h1");
title.textContent = document.title;
element("main").prepend(title);
element("#palette-title").textContent = text("pal.title");

const savedTheme = localStorage.getItem(preferenceKey);
const selectedTheme = themes.find(({ id }) => id === savedTheme) ?? themes[1];
const selector = element("#themes");
for (const theme of themes) {
  const label = document.createElement("label");
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "theme";
  radio.value = theme.id;
  radio.checked = theme === selectedTheme;
  radio.addEventListener("change", () => {
    applyTheme(theme);
    localStorage.setItem(preferenceKey, theme.id);
  });
  label.append(radio, text(theme.label));
  selector.append(label);
}
applyTheme(selectedTheme);

if (Capacitor.getPlatform() === "android") {
  void import("./library/android")
    .then(({ openAndroidLibrary }) => openAndroidLibrary())
    .catch((error: unknown) => console.error("Could not open the local library", error));
  void import("./library/import-android")
    .then(({ mountPdfImport }) => mountPdfImport(element("main"), text))
    .catch((error: unknown) => console.error("Could not start PDF import", error));
}
