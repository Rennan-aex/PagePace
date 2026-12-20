import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import type { Annotation } from "@pagepace/schema";
import catalog from "../../../docs/app/ux/TEXTOS.md?raw";
import "../../../docs/app/ux/tokens.css";
import "./fonts/fonts.css";
import { addGlyph, libraryDocumentIcon, libraryTopography } from "./library/artwork";
import {
  desktopImporter,
  escapeAsBack,
  isDesktop,
  openDesktopLibrary,
  takeDroppedPdfs,
} from "./library/desktop";
import { backupActions } from "./library/desktop-backup";
import { pcShortcut, watchPcBand } from "./library/pc-layout";
import { mountTopography } from "./library/topography-motion";
import type { mountPcNotes } from "./notes/notes-view-pc";
import {
  DEFAULT_PASSAGE_KEY,
  DEFAULT_SPEED_KEY,
  defaultSettings,
  FOCUS_LETTER_KEY,
} from "./reading/book-reading";
import { passageOptions } from "./reading/preparation-view";
import { segmented, settingsHint, speedField } from "./reading/reading-settings-view";
import {
  PASSAGE_COUNTDOWN_KEY,
  PASSAGE_COUNTDOWNS,
  type PassageCountdown,
  passageCountdownFrom,
} from "./reading/selection";
import { button, icon, modal, node, switchRow, toast, undoToast, vectorIcon } from "./ui";
import "./style.css";
import "./pc.css";

type PcNotesView = ReturnType<typeof mountPcNotes>;

const themes = [
  { id: "dia", label: "pal.day", dark: false },
  { id: "tarde", label: "pal.afternoon", dark: false },
  { id: "noite", label: "pal.night", dark: true },
  { id: "meia", label: "pal.midnight", dark: true },
] as const;
type Theme = (typeof themes)[number];
type Language = "pt-BR" | "en";
const languageChoices = [
  { id: "pt-BR", label: "lang.pt", locale: "pt-BR" },
  { id: "en", label: "lang.en", locale: "en-US" },
] as const;

const root = document.documentElement;
const main = document.querySelector("main");
if (!main) throw new Error("Missing reader root");
const texts = new Map<string, Record<Language, string>>();
for (const match of catalog.matchAll(/^\| `([\w.]+)` \| ([^|]+) \| ([^|]+) \|/gm)) {
  const [, key, portuguese, english] = match;
  if (key && portuguese && english)
    texts.set(key, { "pt-BR": portuguese.trim(), en: english.trim() });
}
const savedLanguage = localStorage.getItem("pagepace.language");
let language: Language =
  savedLanguage === "en" || savedLanguage === "pt-BR"
    ? savedLanguage
    : navigator.language.toLowerCase().startsWith("en")
      ? "en"
      : "pt-BR";
let selectedTheme =
  themes.find(({ id }) => id === localStorage.getItem("pagepace.theme")) ?? themes[1];

function text(key: string): string {
  const value = texts.get(key)?.[language];
  if (!value) throw new Error(`Missing catalog entry: ${key}`);
  return value;
}

function applyLanguage() {
  root.lang = language;
  document.title = text("app.name");
}

function applyTheme(theme: Theme) {
  selectedTheme = theme;
  for (const { id } of themes) root.classList.toggle(`t-${id}`, id === theme.id);
  root.style.colorScheme = theme.dark ? "dark" : "light";
  if (Capacitor.isNativePlatform()) {
    void SystemBars.setStyle({ style: theme.dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  }
}

function radio(group: string, name: string, checked: boolean, action: () => void) {
  const input = node("input");
  input.type = "radio";
  input.name = group;
  input.checked = checked;
  input.addEventListener("change", action);
  const label = node("label", undefined, "radio-option");
  label.append(input, node("span", name));
  return label;
}

function palette(group: string, select: (theme: Theme) => void) {
  const choices = node("div", undefined, "preferences");
  for (const theme of themes) {
    const choice = radio(group, text(theme.label), theme === selectedTheme, () => select(theme));
    const swatches = node("span", undefined, `swatches t-${theme.id}`);
    swatches.setAttribute("aria-hidden", "true");
    swatches.append(node("i"), node("i"), node("i"), node("i"));
    choice.append(swatches);
    choices.append(choice);
  }
  return choices;
}

function languages(group: string, select: (value: Language) => void, showCodes = false) {
  const choices = node("div", undefined, "preferences language-options");
  for (const { id, label, locale } of languageChoices) {
    const choice = radio(group, text(label), language === id, () => select(id));
    choice.lang = locale;
    if (showCodes) {
      const code = node("span", text(`${label}.code`), "language-code");
      code.setAttribute("aria-hidden", "true");
      choice.append(code);
    }
    choices.append(choice);
  }
  return choices;
}

const onboardingPaths = {
  back: "M19 12H5M11 6l-6 6 6 6",
  next: "M5 12h14M13 6l6 6-6 6",
  done: "M5 12l5 5L20 7",
} as const;

function onboardingIcon(label: string, symbol: keyof typeof onboardingPaths, action: () => void) {
  const control = icon(label, "", action);
  control.append(vectorIcon(onboardingPaths[symbol]));
  return control;
}

function choiceDialog(title: string) {
  const view = modal(title);
  view.dialog.classList.add("choice-dialog");
  view.heading.tabIndex = -1;
  view.heading.autofocus = true;
  return view;
}

const NAV_GLYPHS = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  notes:
    "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h6m-6 4h6m-6 4h4",
  settings:
    "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.73v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0z",
} as const;

function navGlyph(path: string) {
  const glyph = node("span", undefined, "app-nav-glyph");
  glyph.append(vectorIcon(path));
  return glyph;
}

function firstUse(home: HTMLElement) {
  if (root.classList.contains("pc")) return pcFirstUse(home);
  let step = 0;
  const background = node("div", undefined, "first-use-background library-is-empty");
  background.setAttribute("aria-hidden", "true");
  const topography = libraryTopography();
  const { dialog, body, heading } = choiceDialog(text("set.language"));
  dialog.classList.add("onboarding");
  const progress = node("p", undefined, "onboarding-step");
  progress.id = "onboarding-step";
  heading.before(progress);
  dialog.setAttribute("aria-describedby", progress.id);
  home.append(background);
  dialog.addEventListener("cancel", (event) => event.preventDefault());

  function draw() {
    heading.textContent = text(step === 0 ? "set.language" : "pal.title");
    dialog.setAttribute("aria-label", heading.textContent);
    progress.textContent = text("onboarding.step").replace("{n}", String(step + 1));
    const header = node("header", undefined, "library-header");
    const arrow = vectorIcon("M6 54C10 30 30 18 56 10M42 6l16 4-8 14", "0 0 64 60");
    arrow.classList.add("library-add-arrow");
    const addIcon = node("span", undefined, "icon primary");
    addIcon.append(addGlyph());
    header.append(
      node("h1", text("app.name")),
      addIcon,
      node("p", text("lib.countEmpty"), "library-count"),
      arrow,
    );
    const empty = node("div", undefined, "library-message library-empty");
    const documentIcon = node("span", undefined, "empty-icon");
    documentIcon.append(libraryDocumentIcon());
    empty.append(
      documentIcon,
      node("h2", text("lib.empty.title"), "empty-library-title"),
      node("p", text("lib.empty.hint"), "empty-library-hint"),
    );
    const nav = node("div", undefined, "app-nav");
    const tabs = [
      ["nav.home", NAV_GLYPHS.home],
      ["nav.notes", NAV_GLYPHS.notes],
      ["nav.settings", NAV_GLYPHS.settings],
    ] as const;
    for (const [label, path] of tabs) {
      const tab = node("span", text(label));
      tab.prepend(navGlyph(path));
      nav.append(tab);
    }
    nav.firstElementChild?.classList.add("current");
    background.replaceChildren(topography, header, empty, nav);
    const controls = node("div", undefined, "onboarding-controls");
    const back = onboardingIcon(text("common.back"), "back", () => {
      step--;
      draw();
    });
    back.disabled = step === 0;
    const dots = node("span", undefined, "onboarding-dots");
    dots.setAttribute("aria-hidden", "true");
    dots.append(node("i"), node("i"));
    dots.children[step]?.classList.add("current");
    const next = onboardingIcon(
      text(step === 0 ? "common.next" : "common.done"),
      step === 0 ? "next" : "done",
      () => {
        if (step === 0) {
          step++;
          draw();
        } else {
          localStorage.setItem("pagepace.language", language);
          localStorage.setItem("pagepace.theme", selectedTheme.id);
          localStorage.setItem("pagepace.onboarded", "true");
          dialog.close();
        }
      },
    );
    next.classList.add("primary");
    const options =
      step === 0
        ? languages(
            "onboarding-language",
            (value) => {
              language = value;
              applyLanguage();
              draw();
            },
            true,
          )
        : palette("onboarding-theme", applyTheme);
    controls.append(back, dots, next);
    body.replaceChildren(options, controls);
    if (dialog.open) body.querySelector<HTMLInputElement>("input:checked")?.focus();
  }

  draw();
  dialog.showModal();
  return new Promise<void>((resolve) =>
    dialog.addEventListener(
      "close",
      () => {
        background.remove();
        resolve();
      },
      { once: true },
    ),
  );
}

// TELAS-pc §3 (frames PC 1 and 2): a two-column welcome card over the moving contour lines.
function pcFirstUse(home: HTMLElement) {
  let step = 0;
  const background = node("div", undefined, "pc-first-use");
  background.setAttribute("aria-hidden", "true");
  const artwork = node("div", undefined, "pc-first-topography");
  mountTopography(artwork);
  background.append(artwork);
  home.append(background);
  const { dialog, body, heading } = choiceDialog(text("set.language"));
  dialog.classList.add("onboarding", "pc-onboarding");
  const intro = node("div", undefined, "pc-onboarding-intro");
  const progress = node("p", undefined, "pc-onboarding-step");
  progress.id = "onboarding-step";
  dialog.setAttribute("aria-describedby", progress.id);
  const side = node("div", undefined, "pc-onboarding-main");
  heading.classList.add("pc-onboarding-label");
  side.append(heading, body);
  dialog.replaceChildren(intro, side);
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  let next: HTMLButtonElement | undefined;
  // Enter advances from anywhere in the card except on a button, which keeps its own action.
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || (event.target as Element | null)?.closest("button")) return;
    event.preventDefault();
    next?.click();
  });

  function draw() {
    heading.textContent = text(step === 0 ? "set.language" : "pal.title");
    dialog.setAttribute("aria-label", heading.textContent);
    progress.textContent = text("onboarding.step").replace("{n}", String(step + 1));
    const dots = node("span", undefined, "onboarding-dots pc-onboarding-dots");
    dots.setAttribute("aria-hidden", "true");
    dots.append(node("i"), node("i"));
    dots.children[step]?.classList.add("current");
    const preview = node("div", undefined, "pc-onboarding-preview");
    preview.setAttribute("aria-hidden", "true");
    const previewContent = node("div");
    previewContent.append(node("b"), node("i"), node("i"), node("i"), node("i"));
    preview.append(node("span"), previewContent);
    preview.hidden = step === 0;
    intro.replaceChildren(
      node("p", text("onboarding.title"), "pc-kicker"),
      node("p", text("app.name"), "pc-onboarding-name"),
      progress,
      preview,
      dots,
    );
    const back = button(text("common.back"), () => {
      step--;
      draw();
    });
    back.disabled = step === 0;
    next = button(
      text(step === 0 ? "common.next" : "common.done"),
      () => {
        if (step === 0) {
          step++;
          draw();
        } else {
          localStorage.setItem("pagepace.language", language);
          localStorage.setItem("pagepace.theme", selectedTheme.id);
          localStorage.setItem("pagepace.onboarded", "true");
          dialog.close();
        }
      },
      "primary",
    );
    const controls = node("div", undefined, "pc-onboarding-controls");
    controls.append(back, next);
    const options =
      step === 0
        ? languages(
            "onboarding-language",
            (value) => {
              language = value;
              applyLanguage();
              draw();
            },
            true,
          )
        : palette("onboarding-theme", applyTheme);
    body.replaceChildren(options, controls);
    if (dialog.open) body.querySelector<HTMLInputElement>("input:checked")?.focus();
  }

  draw();
  dialog.showModal();
  return new Promise<void>((resolve) =>
    dialog.addEventListener(
      "close",
      () => {
        background.remove();
        resolve();
      },
      { once: true },
    ),
  );
}

function settingsGroup(id: string, title: string, ...rows: HTMLElement[]) {
  const label = node("p", title, "settings-group-label");
  label.id = id;
  const group = node("div", undefined, "settings-group");
  group.setAttribute("role", "group");
  group.setAttribute("aria-labelledby", id);
  group.append(...rows);
  return [label, group];
}

function linkRow(label: string, action: () => void) {
  const value = node("span", undefined, "settings-value");
  const row = button("", action, "settings-row");
  const chevron = vectorIcon("M9 6l6 6-6 6");
  chevron.classList.add("settings-chevron");
  row.append(node("span", label, "settings-row-text"), value, chevron);
  return { row, value };
}

// M5D-T05 (TELAS-pc §2, A-120): on Windows the tab bar becomes the sidebar, with the live
// contour ornament blurred behind it and "Adicionar PDF" at the bottom.
function pcSidebar(
  nav: HTMLElement,
  tabs: HTMLButtonElement[],
  add: HTMLButtonElement | undefined,
  show: (screen: "home" | "notes" | "settings") => void,
  home: HTMLElement,
  searchHere: () => boolean,
) {
  nav.classList.add("pc-sidebar");
  const artwork = node("div", undefined, "pc-side-topography");
  artwork.setAttribute("aria-hidden", "true");
  mountTopography(artwork, { lineWidth: 3, strong: true });
  const brand = node("div", undefined, "pc-brand");
  const mark = node("span", text("app.name").charAt(0), "pc-brand-mark");
  mark.setAttribute("aria-hidden", "true");
  brand.append(node("span", text("app.name"), "pc-brand-name"), mark);
  const keys = ["Ctrl+1", "Ctrl+2", "Ctrl+3"];
  tabs.forEach((tab, index) => {
    const label = tab.lastChild?.textContent ?? "";
    tab.lastChild?.remove();
    tab.append(node("span", label, "pc-nav-label"));
    tab.title = text("pc.tip")
      .replace("{name}", label)
      .replace("{key}", keys[index] ?? "");
  });
  const bottom = node("div", undefined, "pc-side-bottom");
  if (add) {
    add.classList.add("pc-add");
    add.title = text("pc.tip").replace("{name}", text("lib.add")).replace("{key}", "Ctrl+O");
    add.append(node("span", text("lib.add"), "pc-nav-label"));
    bottom.append(add);
  }
  nav.prepend(artwork, brand);
  nav.append(bottom);
  document.addEventListener("keydown", (event) => {
    const action = pcShortcut(event);
    const app = document.querySelector("main");
    if (!action || app?.inert || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    if (action === "add") {
      show("home");
      if (add && !add.disabled) add.click();
    } else if (action === "search") {
      if (searchHere()) return;
      show("home");
      home.querySelector<HTMLInputElement>(".pc-search input")?.focus();
    } else show(action);
  });
  // TELAS-pc §10: Ctrl+Z undoes a deletion while its toast shows, outside text fields.
  document.addEventListener("keydown", (event) => {
    if (!event.ctrlKey || event.altKey || event.shiftKey || event.key.toLowerCase() !== "z") return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea, [contenteditable]")) return;
    if (undoToast()) event.preventDefault();
  });
  // TELAS-pc §11: files dragged over the window, outside the readers. The shell calls this.
  const layer = node("div", undefined, "pc-drop-layer");
  layer.append(node("p", text("pc.drop"), "pc-drop-text"));
  layer.hidden = true;
  document.body.append(layer);
  const blocked = () =>
    Boolean(document.querySelector("main")?.inert || document.querySelector("dialog[open]"));
  (
    window as { __pagepaceDrag?: (kind: string, pdfs: number, others: number) => void }
  ).__pagepaceDrag = (kind, pdfs, others) => {
    layer.hidden = kind !== "enter" || blocked();
    if (kind !== "drop" || blocked()) return;
    if (pdfs > 0) {
      show("home");
      void takeDroppedPdfs().catch(() => undefined);
    } else if (others > 0) toast(text("pc.notPdf"));
  };
  // TELAS-pc §10: never the WebView2 menu on the library screens (fields keep theirs for now).
  document.addEventListener("contextmenu", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("main") && !target.closest("input, textarea")) event.preventDefault();
  });
}

async function start(container: HTMLElement) {
  applyLanguage();
  applyTheme(selectedTheme);
  if (isDesktop()) {
    root.classList.add("pc");
    watchPcBand(root);
  }
  root.classList.toggle(
    "reduce-effects",
    localStorage.getItem("pagepace.reduceEffects") === "true",
  );
  const home = node("div");
  const settings = node("section", undefined, "settings");
  settings.hidden = true;
  // Notes tab (TELAS-notas-config §1): filled once the library opens (Android, Windows).
  const notes = node("section", undefined, "settings notes");
  notes.hidden = true;
  container.append(home, notes, settings);
  if (localStorage.getItem("pagepace.onboarded") !== "true") await firstUse(home);
  const ask = () => localStorage.getItem("pagepace.askTitle") !== "false";
  let tags: ((host: HTMLElement) => Promise<void>) | undefined;
  let tagCount = () => 0;
  let refreshNotes: (() => Promise<void>) | undefined;
  let pcNotes: PcNotesView | undefined;
  let showScreen: ((screen: "home" | "notes" | "settings", fresh?: boolean) => void) | undefined;
  const desktop = isDesktop();
  let addButton: HTMLButtonElement | undefined;
  if (desktop) escapeAsBack();
  if (Capacitor.getPlatform() === "android" || desktop) {
    try {
      const [{ mountPdfImport, androidPlatform }, { mountNotes }, { mountPcNotes }] =
        await Promise.all([
          import("./library/import-android"),
          import("./notes/notes-view"),
          import("./notes/notes-view-pc"),
        ]);
      // M5-T02: on Windows the shell copies the PDFs and keeps the library (A-107).
      const platform = desktop
        ? { importer: desktopImporter, openLibrary: openDesktopLibrary }
        : androidPlatform;
      const mounted = await mountPdfImport(home, text, ask, platform);
      ({ manageTags: tags, tagCount } = mounted);
      addButton = mounted.add;
      const noteDeps = {
        library: mounted.library,
        text,
        goTo: (annotation: Annotation) => void mounted.flow.goTo(annotation),
        changed: () => void mounted.refresh().catch(() => undefined),
      };
      // M5D-T08 (TELAS-pc §8): the PC has its own Notes screen, which also shows the
      // Highlights of a book (its ⋮) instead of the phone screen.
      if (desktop) {
        const view = mountPcNotes(notes, noteDeps);
        pcNotes = view;
        mounted.flow.useHighlightsScreen((target) => {
          showScreen?.("notes", false);
          void view.showHighlights(target.id).catch(() => undefined);
        });
      }
      const view = pcNotes ?? mountNotes(notes, noteDeps);
      refreshNotes = view.refresh;
      mounted.flow.subscribe(() => {
        if (!notes.hidden) void view.refresh().catch(() => undefined);
      });
    } catch (error) {
      console.error("Could not open local library", error);
      home.append(node("p", text("catalog.openFailed")));
    }
  } else {
    home.append(node("h1", text("app.name")), node("h2", text("lib.empty.title")));
  }

  const settingsIssue = node("p");
  settingsIssue.setAttribute("role", "alert");
  const number = new Intl.NumberFormat(language);
  // Frame 92: Manage tags is a screen of its own under Settings, with a back arrow.
  const tagScreen = node("section", undefined, "settings tag-manager");
  tagScreen.hidden = true;
  const tagContent = node("div", undefined, "tag-manager-content");
  const tagHeader = node("header", undefined, "settings-header tag-manager-header");
  const tagBack = icon(text("common.back"), "", () => showTags(false), "icon tag-manager-back");
  tagBack.append(vectorIcon("M19 12H5M11 6l-6 6 6 6"));
  const tagTitle = node("div");
  tagTitle.append(
    node("h1", text("tags.heading")),
    node("p", text("set.group.library"), "settings-kicker"),
  );
  tagHeader.append(libraryTopography(true), tagBack, tagTitle);
  tagScreen.append(tagHeader, tagContent);
  container.append(tagScreen);
  function showTags(open: boolean) {
    settings.hidden = open;
    tagScreen.hidden = !open;
    if (!open) {
      showTagCount();
      manage.row.focus();
    }
  }
  window.addEventListener("pagepace-back", (event) => {
    if (event.defaultPrevented || tagScreen.hidden) return;
    event.preventDefault();
    showTags(false);
  });
  const manage = linkRow(text("tags.manage"), () => {
    void tags?.(tagContent)
      .then(() => {
        showTags(true);
        tagBack.focus();
      })
      .catch(() => {
        settingsIssue.textContent = text("catalog.openFailed");
      });
  });
  manage.row.disabled = !tags;
  const showTagCount = () => {
    manage.value.textContent = number.format(tagCount());
  };
  const paletteRow = linkRow(text("pal.title"), () => {
    const { dialog, body } = choiceDialog(text("pal.title"));
    body.append(
      palette("settings-theme", (theme) => {
        applyTheme(theme);
        localStorage.setItem("pagepace.theme", theme.id);
        paletteRow.value.textContent = text(theme.label);
      }),
      button(text("common.done"), () => dialog.close()),
    );
    dialog.showModal();
  });
  paletteRow.value.textContent = text(selectedTheme.label);
  // M5-T04 (A-111): only the Windows program keeps its own backup of the library.
  const backupRows = () => {
    const { backup, restore } = backupActions(text);
    return [
      linkRow(text("set.backup"), () => void backup()).row,
      linkRow(text("set.restore"), () => void restore()).row,
    ];
  };
  const languageRow = linkRow(text("set.language"), () => {
    const { dialog, body } = choiceDialog(text("set.language"));
    body.append(
      languages("settings-language", (value) => {
        localStorage.setItem("pagepace.language", value);
      }),
      button(text("common.done"), () => dialog.close()),
    );
    dialog.addEventListener(
      "close",
      () => {
        if (language !== localStorage.getItem("pagepace.language")) location.reload();
      },
      { once: true },
    );
    dialog.showModal();
  });
  languageRow.value.textContent = text(language === "en" ? "lang.en" : "lang.pt");
  // Defaults for books opened for the first time (TELAS-notas-config, A-086).
  const readingDefaults = () =>
    defaultSettings(
      localStorage.getItem(DEFAULT_SPEED_KEY),
      localStorage.getItem(DEFAULT_PASSAGE_KEY),
    );
  const speedRow = linkRow(text("set.defaultSpeed"), () => {
    const { dialog, body } = choiceDialog(text("set.defaultSpeed"));
    const speed = speedField(text, readingDefaults().speedWpm);
    body.append(
      speed.wrapper,
      settingsHint(text("speed.hint")),
      button(text("common.done"), () => dialog.close()),
    );
    dialog.addEventListener(
      "close",
      () => {
        localStorage.setItem(DEFAULT_SPEED_KEY, String(speed.value));
        showReadingDefaults();
      },
      { once: true },
    );
    dialog.showModal();
  });
  const passageRow = linkRow(text("chunk.label"), () => {
    const { dialog, body } = choiceDialog(text("chunk.label"));
    const passage = segmented(
      text("chunk.label"),
      passageOptions(text),
      readingDefaults().passageKind,
      (value) => {
        localStorage.setItem(DEFAULT_PASSAGE_KEY, value);
        showReadingDefaults();
      },
    );
    body.append(
      passage.group,
      button(text("common.done"), () => dialog.close()),
    );
    dialog.showModal();
  });
  // Wait before Dinâmico reads a passage selected in the PDF (TELAS-notas-config §2, A-028).
  const countdownLabel = (value: PassageCountdown) =>
    value === 0
      ? text("set.countdown.none")
      : text("set.countdown.seconds").replace("{n}", number.format(value));
  const countdownRow = linkRow(text("set.countdown"), () => {
    const { dialog, body } = choiceDialog(text("set.countdown"));
    const choice = segmented(
      text("set.countdown"),
      PASSAGE_COUNTDOWNS.map((value) => ({ value: String(value), label: countdownLabel(value) })),
      String(passageCountdownFrom(localStorage.getItem(PASSAGE_COUNTDOWN_KEY))),
      (value) => {
        localStorage.setItem(PASSAGE_COUNTDOWN_KEY, value);
        showReadingDefaults();
      },
    );
    const hint = settingsHint(text("set.countdown.body"));
    hint.classList.add("countdown-hint");
    body.append(
      hint,
      choice.group,
      button(text("common.done"), () => dialog.close()),
    );
    dialog.showModal();
  });
  function showReadingDefaults() {
    countdownRow.value.textContent = countdownLabel(
      passageCountdownFrom(localStorage.getItem(PASSAGE_COUNTDOWN_KEY)),
    );
    const defaults = readingDefaults();
    speedRow.value.textContent = text("speed.short").replace(
      "{n}",
      number.format(defaults.speedWpm),
    );
    passageRow.value.textContent = text(`chunk.${defaults.passageKind}`);
  }
  showReadingDefaults();
  // The reader and "Como você quer ler?" also change the focus letter.
  const focusRow = switchRow(
    text("focus.title"),
    localStorage.getItem(FOCUS_LETTER_KEY) === "true",
    (value) => localStorage.setItem(FOCUS_LETTER_KEY, String(value)),
    text("focus.desc"),
  );
  const focusSwitch = focusRow.querySelector("input") as HTMLInputElement;
  const settingsHeader = node("header", undefined, "settings-header");
  settingsHeader.append(
    libraryTopography(true),
    node("h1", text("set.title")),
    node("p", text("set.kicker"), "settings-kicker"),
  );
  settings.append(
    settingsHeader,
    ...settingsGroup(
      "settings-reading",
      text("set.group.reading"),
      speedRow.row,
      passageRow.row,
      countdownRow.row,
      focusRow,
    ),
    ...settingsGroup(
      "settings-library",
      text("set.group.library"),
      switchRow(text("set.askTitle"), ask(), (value) =>
        localStorage.setItem("pagepace.askTitle", String(value)),
      ),
      manage.row,
    ),
    settingsIssue,
    ...settingsGroup(
      "settings-appearance",
      text("set.group.appearance"),
      paletteRow.row,
      switchRow(
        text("set.reduce"),
        root.classList.contains("reduce-effects"),
        (value) => {
          root.classList.toggle("reduce-effects", value);
          localStorage.setItem("pagepace.reduceEffects", String(value));
        },
        text("set.reduce.hint"),
      ),
    ),
    ...settingsGroup(
      "settings-app",
      text("set.group.app"),
      languageRow.row,
      ...(desktop ? backupRows() : []),
    ),
  );

  // TELAS-pc §9 (M5D-T05): two columns on the PC, the index at the left and the form at the
  // right, with the short choices as inline controls instead of dialogs.
  let pcTagHost: HTMLElement | undefined;
  let markSettingsIndex: (() => void) | undefined;
  if (desktop) {
    settings.classList.add("pc-settings");
    const artwork = node("div", undefined, "pc-band-topography");
    artwork.setAttribute("aria-hidden", "true");
    mountTopography(artwork);
    settingsHeader.querySelector(".library-header-topography")?.replaceWith(artwork);
    settingsHeader.classList.add("pc-band");
    const select = (
      label: string,
      options: readonly { value: string; label: string }[],
      current: string,
      change: (value: string) => void,
    ) => {
      const control = node("select", undefined, "pc-select");
      control.setAttribute("aria-label", label);
      for (const option of options) {
        const item = node("option", option.label);
        item.value = option.value;
        control.append(item);
      }
      control.value = current;
      control.addEventListener("change", () => change(control.value));
      return control;
    };
    const inlineRow = (label: string, control: HTMLElement, hint?: string) => {
      const row = node("div", undefined, "settings-row pc-settings-row");
      const copy = node("span", undefined, "settings-row-text");
      copy.append(node("span", label));
      if (hint) copy.append(node("small", hint, "settings-hint"));
      row.append(copy, control);
      return row;
    };
    const speed = speedField(text, readingDefaults().speedWpm, (value) =>
      localStorage.setItem(DEFAULT_SPEED_KEY, String(value)),
    );
    // Frame PC 46: the short unit beside the field (the input keeps the full name).
    const unit = speed.wrapper.querySelector(".number-unit");
    if (unit) unit.textContent = text("pc.wpm");
    speedRow.row.replaceWith(
      inlineRow(text("set.defaultSpeed"), speed.wrapper, text("speed.hint")),
    );
    passageRow.row.replaceWith(
      inlineRow(
        text("chunk.label"),
        select(text("chunk.label"), passageOptions(text), readingDefaults().passageKind, (value) =>
          localStorage.setItem(DEFAULT_PASSAGE_KEY, value),
        ),
      ),
    );
    countdownRow.row.replaceWith(
      inlineRow(
        text("set.countdown"),
        select(
          text("set.countdown"),
          PASSAGE_COUNTDOWNS.map((value) => ({
            value: String(value),
            label: countdownLabel(value),
          })),
          String(passageCountdownFrom(localStorage.getItem(PASSAGE_COUNTDOWN_KEY))),
          (value) => localStorage.setItem(PASSAGE_COUNTDOWN_KEY, value),
        ),
        text("set.countdown.body"),
      ),
    );
    const swatches = palette("pc-settings-theme", (theme) => {
      applyTheme(theme);
      localStorage.setItem("pagepace.theme", theme.id);
    });
    swatches.classList.add("pc-palette");
    paletteRow.row.replaceWith(inlineRow(text("pal.title"), swatches));
    languageRow.row.replaceWith(
      inlineRow(
        text("set.language"),
        select(
          text("set.language"),
          languageChoices.map(({ id, label }) => ({ value: id, label: text(label) })),
          language,
          (value) => {
            localStorage.setItem("pagepace.language", value);
            location.reload();
          },
        ),
      ),
    );
    // Gerenciar tags is a table inside the Biblioteca group, renamed in place (frame PC 47).
    pcTagHost = node("div", undefined, "pc-tag-manager");
    pcTagHost.append(node("p", text("tags.manage"), "pc-settings-subtitle"));
    const tagTable = node("div");
    pcTagHost.append(tagTable);
    manage.row.replaceWith(pcTagHost);
    const index = node("nav", undefined, "pc-settings-index");
    index.setAttribute("aria-label", text("set.title"));
    const form = node("div", undefined, "pc-settings-form");
    const labels = [...settings.querySelectorAll<HTMLElement>(".settings-group-label")];
    // The entry clicked stays marked even when its group cannot scroll up to the top.
    let chosen = -1;
    const entries = labels.map((label, position) => {
      const entry = button(label.textContent ?? "", () => {
        chosen = position;
        form.scrollTo({ top: label.offsetTop - form.offsetTop - 8 });
        markCurrent();
      });
      index.append(entry);
      return entry;
    });
    form.append(...[...settings.children].filter((child) => child !== settingsHeader));
    const body = node("div", undefined, "pc-settings-body");
    body.append(index, form);
    settings.append(body);
    const markCurrent = () => {
      let current = 0;
      // Hidden (another screen in front), the form measures 0 and would mark the last entry.
      if (form.clientHeight > 0) {
        labels.forEach((label, position) => {
          if (label.offsetTop - form.offsetTop - 24 <= form.scrollTop) current = position;
        });
        const bottom = form.scrollTop + form.clientHeight >= form.scrollHeight - 2;
        if (bottom) current = chosen >= 0 ? chosen : labels.length - 1;
        else if (chosen >= 0 && current !== chosen) chosen = -1;
      }
      entries.forEach((entry, position) => {
        entry.setAttribute("aria-current", String(position === current));
      });
    };
    form.addEventListener("scroll", markCurrent, { passive: true });
    markCurrent();
    markSettingsIndex = markCurrent;
  }

  const nav = node("nav", undefined, "app-nav");
  const homeTab = button(text("nav.home"), () => show("home"));
  const notesTab = button(text("nav.notes"), () => show("notes"));
  notesTab.disabled = !refreshNotes;
  const settingsTab = button(text("nav.settings"), () => show("settings"));
  const tabArtwork = [
    [homeTab, NAV_GLYPHS.home],
    [notesTab, NAV_GLYPHS.notes],
    [settingsTab, NAV_GLYPHS.settings],
  ] as const;
  for (const [tab, path] of tabArtwork) tab.prepend(navGlyph(path));
  function show(screen: "home" | "notes" | "settings", fresh = true) {
    // The sidebar's Notas goes back to all the notes; the ⋮ of a book asks for its highlights.
    if (screen === "notes" && fresh) pcNotes?.showNotes();
    if (screen === "settings") {
      showTagCount();
      const table = pcTagHost?.lastElementChild;
      if (table instanceof HTMLElement) void tags?.(table).catch(() => undefined);
      focusSwitch.checked = localStorage.getItem(FOCUS_LETTER_KEY) === "true";
    }
    if (screen === "notes" && fresh) void refreshNotes?.().catch(() => undefined);
    home.hidden = screen !== "home";
    notes.hidden = screen !== "notes";
    settings.hidden = screen !== "settings";
    if (screen === "settings") markSettingsIndex?.();
    tagScreen.hidden = true;
    homeTab.setAttribute("aria-pressed", String(screen === "home"));
    notesTab.setAttribute("aria-pressed", String(screen === "notes"));
    settingsTab.setAttribute("aria-pressed", String(screen === "settings"));
  }
  showScreen = show;
  // Frame PC 7: "Gerenciar tags" at the end of the library's Tags list opens the tag table.
  document.addEventListener("pagepace:manage-tags", () => {
    show("settings");
    pcTagHost?.scrollIntoView({ block: "start" });
    pcTagHost?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  });
  nav.append(homeTab, notesTab, settingsTab);
  container.append(nav);
  if (desktop) {
    pcSidebar(nav, [homeTab, notesTab, settingsTab], addButton, show, home, () =>
      notes.hidden ? false : (pcNotes?.focusSearch(), true),
    );
  }
  show("home");
}

void start(main);
