export type Text = (key: string) => string;

window.addEventListener("pagepace-back", (event) => {
  const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[open]")).at(-1);
  if (!dialog) return;
  event.preventDefault();
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
});

export function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  content?: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (content !== undefined) element.textContent = content;
  if (className) element.className = className;
  return element;
}

export function button(label: string, action?: () => void, className?: string) {
  const control = node("button", label, className);
  control.type = "button";
  if (action) control.addEventListener("click", action);
  return control;
}

export function icon(label: string, glyph: string, action?: () => void, className = "icon") {
  const control = button(glyph, action, className);
  control.setAttribute("aria-label", label);
  return control;
}

export function vectorIcon(d: string, viewBox = "0 0 24 24") {
  const namespace = "http://www.w3.org/2000/svg";
  const graphic = document.createElementNS(namespace, "svg");
  graphic.setAttribute("viewBox", viewBox);
  graphic.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", d);
  graphic.append(path);
  return graphic;
}

export function field(label: string, value = "", required = false) {
  const input = node("input");
  input.value = value;
  input.required = required;
  const wrapper = node("label", label, "form-field");
  wrapper.append(input);
  return { input, wrapper };
}

export function modal(title: string) {
  const dialog = node("dialog");
  dialog.setAttribute("aria-label", title);
  const body = node("div", undefined, "dialog-body");
  const heading = node("h2", title);
  dialog.append(heading, body);
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog || dialog.matches(".busy, .onboarding")) return;
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      dialog.close();
  });
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  return { dialog, body, heading };
}

export function actions(
  text: Text,
  dialog: HTMLDialogElement,
  label: string,
  submit: () => Promise<void>,
  danger = false,
  cancel = true,
) {
  const form = node("form", undefined, "form-actions");
  const back = button(text("common.cancel"), () => dialog.close());
  const save = node("button", text(label), danger ? "danger" : "primary");
  const issue = node("p", undefined, "form-issue");
  issue.setAttribute("role", "alert");
  form.append(...(cancel ? [back] : []), save, issue);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    back.disabled = save.disabled = true;
    dialog.addEventListener("cancel", preventCancel);
    dialog.classList.add("busy");
    issue.textContent = "";
    try {
      await submit();
      dialog.returnValue = "saved";
      dialog.close();
    } catch {
      issue.textContent = text("catalog.changeFailed");
    } finally {
      back.disabled = save.disabled = false;
      dialog.removeEventListener("cancel", preventCancel);
      dialog.classList.remove("busy");
    }
  });
  return form;
}

function preventCancel(event: Event) {
  event.preventDefault();
}

export function popoverDivider() {
  const divider = node("hr", undefined, "popover-divider");
  divider.setAttribute("aria-hidden", "true");
  return divider;
}

export function popover(
  anchor: HTMLElement,
  label: string,
  items: HTMLElement[],
  {
    className = "",
    gap = 0,
    align = "end",
  }: { className?: string; gap?: number; align?: "start" | "end" } = {},
) {
  const dialog = node("dialog", undefined, "popover");
  if (className) dialog.classList.add(className);
  dialog.setAttribute("aria-label", label);
  // An anchor hidden while the menu was being prepared (the ⋮ of a card shows only under the
  // pointer) would put the menu off the window: use the nearest box that is still drawn.
  let shown: HTMLElement | null = anchor;
  while (shown && shown.getClientRects().length === 0) shown = shown.parentElement;
  const bounds = (shown ?? anchor).getBoundingClientRect();
  // "start" (PC menus opened at the pointer or under a dropdown) lines up the left edges.
  if (align === "start") dialog.style.insetInlineStart = `${Math.max(8, bounds.left)}px`;
  else
    dialog.style.insetInlineEnd = `${Math.max(8, document.documentElement.clientWidth - bounds.right)}px`;
  dialog.style.insetBlockStart = `${bounds.bottom + gap}px`;
  dialog.append(...items);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.addEventListener("click", (event) => {
    const target = event.target;
    if (
      target === dialog ||
      (target instanceof Node &&
        items.some((item) => item instanceof HTMLButtonElement && item.contains(target)))
    )
      dialog.close();
  });
  dialog.showModal();
  // Keep the menu clear of the bottom navigation, not only of the window edge.
  const nav = document.querySelector<HTMLElement>("nav.app-nav:not(.pc-sidebar)");
  const floor = nav?.getClientRects().length ? nav.getBoundingClientRect().top : window.innerHeight;
  if (dialog.getBoundingClientRect().bottom > floor - 8) {
    dialog.style.insetBlockStart = `${Math.max(8, bounds.top - gap - dialog.offsetHeight)}px`;
  }
  const overflow =
    dialog.getBoundingClientRect().right - (document.documentElement.clientWidth - 8);
  if (align === "start" && overflow > 0) {
    dialog.style.insetInlineStart = `${Math.max(8, bounds.left - overflow)}px`;
  }
  return dialog;
}

export function switchRow(
  label: string,
  checked: boolean,
  change: (value: boolean) => void,
  hint?: string,
) {
  const input = node("input", undefined, "settings-switch");
  input.type = "checkbox";
  input.setAttribute("role", "switch");
  input.checked = checked;
  input.addEventListener("change", () => change(input.checked));
  const copy = node("span", undefined, "settings-row-text");
  copy.append(node("span", label));
  if (hint) copy.append(node("small", hint, "settings-hint"));
  const row = node("label", undefined, "settings-row");
  row.append(copy, input);
  return row;
}

/** The toast shown now; a new one replaces it and lets it finish (DESIGN §4). */
let currentToast: { finish(): void; undo?: () => void } | undefined;

/** Ctrl+Z on the PC (TELAS-pc §10): runs the toast's Desfazer while it shows. */
export function undoToast() {
  if (!currentToast?.undo) return false;
  currentToast.undo();
  return true;
}

/**
 * Toast (DESIGN §4): `--tbg` with `--tfg` text and the action in `--hot-1`, above the
 * bottom bar, gone after 5 s. `expired` runs when it leaves without the action.
 */
export function toast(
  message: string,
  // `undo: false` marks an action that is not Desfazer (Abrir of a repeated book): no Ctrl+Z.
  action?: { label: string; run: () => void; undo?: boolean },
  expired?: () => void,
  timeoutMs = 5000,
) {
  currentToast?.finish();
  const element = node("div", undefined, "toast");
  element.setAttribute("role", "status");
  element.append(node("span", message, "toast-text"));
  let done = false;
  const end = (undo: boolean) => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    element.remove();
    if (currentToast === handle) currentToast = undefined;
    if (undo) action?.run();
    else expired?.();
  };
  if (action) element.append(button(action.label, () => end(true), "toast-action"));
  // The PC shows the shortcut of Desfazer beside it (frame PC 44).
  const undoable = action !== undefined && action.undo !== false;
  if (undoable && document.documentElement.classList.contains("pc")) {
    const key = node("kbd", "Ctrl+Z", "toast-key");
    key.setAttribute("aria-hidden", "true");
    element.append(key);
  }
  const handle = { finish: () => end(false), undo: undoable ? () => end(true) : undefined };
  currentToast = handle;
  const timer = window.setTimeout(() => end(false), timeoutMs);
  // Inside an open modal dialog the toast must sit in the top layer too.
  const host = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[open]")).at(-1);
  (host ?? document.body).append(element);
  return handle;
}
