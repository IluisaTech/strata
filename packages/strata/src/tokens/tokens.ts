/* eslint-disable */
// Generated from tokens/*.tokens.json by scripts/build-tokens.mjs — do not edit.
// `npm run tokens` regenerates it; test/tokens.test.ts fails when it is stale.

/** Every token's CSS custom property, in source order. */
export type TokenName =
  | "--bg-frame"
  | "--bg-canvas"
  | "--bg-surface"
  | "--bg-raised"
  | "--bg-sunken"
  | "--fill-strong"
  | "--fill-open"
  | "--border-subtle"
  | "--border-strong"
  | "--border-hover"
  | "--border-control"
  | "--font-sans"
  | "--font-mono"
  | "--ease"
  | "--dur-1"
  | "--dur-2"
  | "--duration-instant"
  | "--duration-quick"
  | "--duration-standard"
  | "--duration-deliberate"
  | "--ease-enter"
  | "--ease-exit"
  | "--ease-move"
  | "--ease-emphasis"
  | "--fg"
  | "--fg-muted"
  | "--fg-faint"
  | "--accent"
  | "--accent-fg"
  | "--accent-weak"
  | "--link"
  | "--action"
  | "--action-fg"
  | "--tone-success-fg"
  | "--tone-success-bg"
  | "--tone-success-border"
  | "--tone-warning-fg"
  | "--tone-warning-bg"
  | "--tone-warning-border"
  | "--tone-danger-fg"
  | "--tone-danger-bg"
  | "--tone-danger-border"
  | "--tone-info-fg"
  | "--tone-info-bg"
  | "--tone-info-border"
  | "--tone-violet-fg"
  | "--tone-violet-bg"
  | "--tone-violet-border"
  | "--tone-neutral-fg"
  | "--tone-neutral-bg"
  | "--tone-neutral-border"
  | "--bg-console"
  | "--fg-console"
  | "--fg-console-dim"
  | "--fg-console-faint"
  | "--radius-sm"
  | "--radius-md"
  | "--radius-lg"
  | "--shadow-float"
  | "--shadow-notice"
  | "--shadow-raised"
  | "--scrim"
  | "--focus-halo"
  | "--space-section"
  | "--space-block"
  | "--space-inline"
  | "--row-h"
  | "--nav-width"
  | "--chart-1"
  | "--chart-2"
  | "--chart-3"
  | "--chart-4"
  | "--chart-5"
  | "--chart-6"
  | "--chart-7"
  | "--chart-8"
  | "--chart-reference"
  | "--chart-h-sm"
  | "--chart-h-md"
  | "--chart-h-lg";

export type TokenType = "color" | "fontFamily" | "cubicBezier" | "duration" | "dimension" | "shadow";

export interface TokenMeta {
  /** The token's path in the semantic or component tier, e.g. `surface.canvas`. */
  id: string;
  /** Its top-level group. */
  group: string;
  type: TokenType;
  description: string;
  /** False for a token that is the same in both themes (the terminal surface, radii, space). */
  themed: boolean;
}

export const TOKEN_META: Record<TokenName, TokenMeta> = {
  "--bg-frame": { id: "surface.frame", group: "surface", type: "color", description: "The rail, the app bar, the section nav", themed: true },
  "--bg-canvas": { id: "surface.canvas", group: "surface", type: "color", description: "The page: paper", themed: true },
  "--bg-surface": { id: "surface.surface", group: "surface", type: "color", description: "A panel, a card, an input or a control: `bg-panel` in the Tailwind preset", themed: true },
  "--bg-raised": { id: "surface.raised", group: "surface", type: "color", description: "A popover, a flyout, a dialog — the only plane with a shadow", themed: true },
  "--bg-sunken": { id: "surface.sunken", group: "surface", type: "color", description: "A table header band, a row hover, inline code", themed: true },
  "--fill-strong": { id: "surface.strong", group: "surface", type: "color", description: "A grey shape that must be seen: a track, a bar, a separator dot, a scrollbar thumb. Never a border", themed: true },
  "--fill-open": { id: "surface.open", group: "surface", type: "color", description: "The fill of an open trigger (aria-expanded + data-open-fill). Light: the neutral tint; dark: an opaque step above the surfaces, dark enough that faint text and links on it stay at 4.5:1 or more (4.61:1 and 4.51:1). A named token, so no caller reaches for revert-layer", themed: true },
  "--border-subtle": { id: "edge.subtle", group: "edge", type: "color", description: "The one resting edge: cards, tables, fields, buttons, chips, menus", themed: true },
  "--border-strong": { id: "edge.strong", group: "edge", type: "color", description: "The same resting edge as --border-subtle (kept as a name)", themed: true },
  "--border-hover": { id: "edge.hover", group: "edge", type: "color", description: "An edge under the pointer or on a focused field: one step darker, same width", themed: true },
  "--border-control": { id: "edge.control", group: "edge", type: "color", description: "The same resting edge as --border-subtle. One border colour at rest, over 3:1 for a field edge: a field reads by its label, placeholder and fill", themed: true },
  "--font-sans": { id: "font.sans", group: "font", type: "fontFamily", description: "Words: everything (the system-first stack)", themed: false },
  "--font-mono": { id: "font.mono", group: "font", type: "fontFamily", description: "Code only: a code block, a log, a command, an editor", themed: false },
  "--ease": { id: "motion.ease", group: "motion", type: "cubicBezier", description: "The one curve of 0.2; the same as --ease-enter", themed: false },
  "--dur-1": { id: "motion.dur-1", group: "motion", type: "duration", description: "A small thing moving: a menu, a hover (the same as --duration-quick)", themed: false },
  "--dur-2": { id: "motion.dur-2", group: "motion", type: "duration", description: "A panel moving (the same as --duration-standard)", themed: false },
  "--duration-instant": { id: "motion.duration-instant", group: "motion", type: "duration", description: "Feedback with no travel: a press, a hover tint, a selection moving down a list; also the exit of a small surface", themed: false },
  "--duration-quick": { id: "motion.duration-quick", group: "motion", type: "duration", description: "A small surface arriving: a menu, popover, tooltip, a submenu; the exit of a dialog or a toast", themed: false },
  "--duration-standard": { id: "motion.duration-standard", group: "motion", type: "duration", description: "A container arriving: a dialog, a drawer, a toast, content replacing a placeholder; a toast stack moving", themed: false },
  "--duration-deliberate": { id: "motion.duration-deliberate", group: "motion", type: "duration", description: "An action with gravity landing: an error appearing, a destructive confirm, a publish or save that succeeded. Never on a path the user waits through", themed: false },
  "--ease-enter": { id: "motion.ease-enter", group: "motion", type: "cubicBezier", description: "Decelerate: something arriving settles in (the house curve)", themed: false },
  "--ease-exit": { id: "motion.ease-exit", group: "motion", type: "cubicBezier", description: "Accelerate: something leaving gets out of the way", themed: false },
  "--ease-move": { id: "motion.ease-move", group: "motion", type: "cubicBezier", description: "Standard: something on screen changing place or size", themed: false },
  "--ease-emphasis": { id: "motion.ease-emphasis", group: "motion", type: "cubicBezier", description: "Emphasis without overshoot: an action with gravity (an error, a destructive confirm, a success)", themed: false },
  "--fg": { id: "ink.fg", group: "ink", type: "color", description: "The data", themed: true },
  "--fg-muted": { id: "ink.muted", group: "ink", type: "color", description: "The sentence about the data", themed: true },
  "--fg-faint": { id: "ink.faint", group: "ink", type: "color", description: "Metadata: an id, a count, a timestamp", themed: true },
  "--accent": { id: "accent.base", group: "accent", type: "color", description: "The chrome colour, ink on light and silver on dark: focus rings, the selected row, a selected segment. Never a status; links use --link", themed: true },
  "--accent-fg": { id: "accent.fg", group: "accent", type: "color", description: "Text on an accent fill", themed: true },
  "--accent-weak": { id: "accent.weak", group: "accent", type: "color", description: "The selection tint", themed: true },
  "--link": { id: "accent.link", group: "accent", type: "color", description: "A link: a faint cool slate-indigo (OKLCH hue 281, chroma .08–.10), the one hue the chrome keeps. AA on every surface in both themes (light 4.8–5.5:1, dark 4.5–6.1:1); against body text 3.06:1 in light and 2.64:1 in dark — 3:1 in dark would break AA on the raised and tinted surfaces, so dark is set as far from body text as AA allows; 30° and a chroma step from `--tone-info-fg` (hue 251), far from success (161). Underlined on hover and focus", themed: true },
  "--action": { id: "action.base", group: "action", type: "color", description: "The primary button fill", themed: true },
  "--action-fg": { id: "action.fg", group: "action", type: "color", description: "Text on the primary button", themed: true },
  "--tone-success-fg": { id: "tone.success.fg", group: "tone", type: "color", description: "", themed: true },
  "--tone-success-bg": { id: "tone.success.bg", group: "tone", type: "color", description: "", themed: true },
  "--tone-success-border": { id: "tone.success.border", group: "tone", type: "color", description: "", themed: true },
  "--tone-warning-fg": { id: "tone.warning.fg", group: "tone", type: "color", description: "", themed: true },
  "--tone-warning-bg": { id: "tone.warning.bg", group: "tone", type: "color", description: "", themed: true },
  "--tone-warning-border": { id: "tone.warning.border", group: "tone", type: "color", description: "", themed: true },
  "--tone-danger-fg": { id: "tone.danger.fg", group: "tone", type: "color", description: "", themed: true },
  "--tone-danger-bg": { id: "tone.danger.bg", group: "tone", type: "color", description: "", themed: true },
  "--tone-danger-border": { id: "tone.danger.border", group: "tone", type: "color", description: "", themed: true },
  "--tone-info-fg": { id: "tone.info.fg", group: "tone", type: "color", description: "", themed: true },
  "--tone-info-bg": { id: "tone.info.bg", group: "tone", type: "color", description: "", themed: true },
  "--tone-info-border": { id: "tone.info.border", group: "tone", type: "color", description: "", themed: true },
  "--tone-violet-fg": { id: "tone.violet.fg", group: "tone", type: "color", description: "", themed: true },
  "--tone-violet-bg": { id: "tone.violet.bg", group: "tone", type: "color", description: "", themed: true },
  "--tone-violet-border": { id: "tone.violet.border", group: "tone", type: "color", description: "", themed: true },
  "--tone-neutral-fg": { id: "tone.neutral.fg", group: "tone", type: "color", description: "", themed: true },
  "--tone-neutral-bg": { id: "tone.neutral.bg", group: "tone", type: "color", description: "", themed: true },
  "--tone-neutral-border": { id: "tone.neutral.border", group: "tone", type: "color", description: "", themed: true },
  "--bg-console": { id: "console.bg", group: "console", type: "color", description: "The always-dark block for logs and commands", themed: false },
  "--fg-console": { id: "console.fg", group: "console", type: "color", description: "Log output", themed: false },
  "--fg-console-dim": { id: "console.dim", group: "console", type: "color", description: "A timestamp in the gutter", themed: false },
  "--fg-console-faint": { id: "console.faint", group: "console", type: "color", description: "A line number", themed: false },
  "--radius-sm": { id: "radius.sm", group: "radius", type: "dimension", description: "A tag, a chip, a checkbox, a kbd, inline code", themed: false },
  "--radius-md": { id: "radius.md", group: "radius", type: "dimension", description: "A control (input, select, segmented control; a ghost or bare glyph button), a row or menu item, a code block", themed: false },
  "--radius-lg": { id: "radius.lg", group: "radius", type: "dimension", description: "A card, a panel, a plane or task group, a popover, a flyout, a dialog, a toast", themed: false },
  "--shadow-float": { id: "elevation.float", group: "elevation", type: "shadow", description: "Level 1: a surface opened from a control and anchored to it — menu, submenu, context menu, popover, listbox, tooltip, flyout", themed: true },
  "--shadow-notice": { id: "elevation.notice", group: "elevation", type: "shadow", description: "Level 2: a surface that arrives on its own and stays a while — a toast", themed: true },
  "--shadow-raised": { id: "elevation.raised", group: "elevation", type: "shadow", description: "Level 3: a modal container over a scrim — Dialog, Drawer, Sheet, the command palette", themed: true },
  "--scrim": { id: "overlay.scrim", group: "overlay", type: "color", description: "The backdrop behind a Dialog, a Drawer or the command palette: the page stays readable, dimmed", themed: true },
  "--focus-halo": { id: "overlay.focus-halo", group: "overlay", type: "color", description: "The 3px ring around a focused text control, whose border is the accent", themed: true },
  "--space-section": { id: "space.section", group: "space", type: "dimension", description: "Between one section of a page and the next", themed: false },
  "--space-block": { id: "space.block", group: "space", type: "dimension", description: "Between a heading and its content", themed: false },
  "--space-inline": { id: "space.inline", group: "space", type: "dimension", description: "Between two things on one line", themed: false },
  "--row-h": { id: "space.row", group: "space", type: "dimension", description: "A table or list row", themed: false },
  "--nav-width": { id: "layout.nav-width", group: "layout", type: "dimension", description: "Every navigation band that is not the rail", themed: false },
  "--chart-1": { id: "chart.1", group: "chart", type: "color", description: "blue", themed: true },
  "--chart-2": { id: "chart.2", group: "chart", type: "color", description: "orange", themed: true },
  "--chart-3": { id: "chart.3", group: "chart", type: "color", description: "teal", themed: true },
  "--chart-4": { id: "chart.4", group: "chart", type: "color", description: "violet", themed: true },
  "--chart-5": { id: "chart.5", group: "chart", type: "color", description: "magenta", themed: true },
  "--chart-6": { id: "chart.6", group: "chart", type: "color", description: "ochre", themed: true },
  "--chart-7": { id: "chart.7", group: "chart", type: "color", description: "cyan", themed: true },
  "--chart-8": { id: "chart.8", group: "chart", type: "color", description: "green", themed: true },
  "--chart-reference": { id: "chart.reference", group: "chart", type: "color", description: "A limit, a request, a threshold", themed: true },
  "--chart-h-sm": { id: "chart-height.sm", group: "chart-height", type: "dimension", description: "", themed: false },
  "--chart-h-md": { id: "chart-height.md", group: "chart-height", type: "dimension", description: "", themed: false },
  "--chart-h-lg": { id: "chart-height.lg", group: "chart-height", type: "dimension", description: "", themed: false },
};

/** Resolved values per theme. A theme-invariant token has the same value in both. */
export const TOKENS: Record<'light' | 'dark', Record<TokenName, string>> = {
  light: {
    "--bg-frame": "#f0f0f2",
    "--bg-canvas": "#fafafb",
    "--bg-surface": "#ffffff",
    "--bg-raised": "#ffffff",
    "--bg-sunken": "#f2f2f4",
    "--fill-strong": "#c9c9d0",
    "--fill-open": "#efeff2",
    "--border-subtle": "#dedee3",
    "--border-strong": "#dedee3",
    "--border-hover": "#c9c9d0",
    "--border-control": "#dedee3",
    "--font-sans": "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', sans-serif",
    "--font-mono": "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    "--ease": "cubic-bezier(.2, .8, .2, 1)",
    "--dur-1": "120ms",
    "--dur-2": "200ms",
    "--duration-instant": "80ms",
    "--duration-quick": "120ms",
    "--duration-standard": "200ms",
    "--duration-deliberate": "320ms",
    "--ease-enter": "cubic-bezier(.2, .8, .2, 1)",
    "--ease-exit": "cubic-bezier(.4, 0, 1, 1)",
    "--ease-move": "cubic-bezier(.2, 0, 0, 1)",
    "--ease-emphasis": "cubic-bezier(.05, .7, .1, 1)",
    "--fg": "#1c1d21",
    "--fg-muted": "#5a5c65",
    "--fg-faint": "#666871",
    "--accent": "#26272d",
    "--accent-fg": "#ffffff",
    "--accent-weak": "#ececf0",
    "--link": "#6163a2",
    "--action": "#1c1d21",
    "--action-fg": "#ffffff",
    "--tone-success-fg": "#1c6b4b",
    "--tone-success-bg": "#e8f4ed",
    "--tone-success-border": "#dedee3",
    "--tone-warning-fg": "#8a5a12",
    "--tone-warning-bg": "#fbf1e0",
    "--tone-warning-border": "#dedee3",
    "--tone-danger-fg": "#a3342b",
    "--tone-danger-bg": "#fcebe9",
    "--tone-danger-border": "#f0cbc6",
    "--tone-info-fg": "#2a5d92",
    "--tone-info-bg": "#e9f1fa",
    "--tone-info-border": "#dedee3",
    "--tone-violet-fg": "#6447b8",
    "--tone-violet-bg": "#f0ebfa",
    "--tone-violet-border": "#dedee3",
    "--tone-neutral-fg": "#5a5c65",
    "--tone-neutral-bg": "#efeff2",
    "--tone-neutral-border": "#dedee3",
    "--bg-console": "#18191c",
    "--fg-console": "#e6e7ea",
    "--fg-console-dim": "#a8a9b0",
    "--fg-console-faint": "#86888f",
    "--radius-sm": "3px",
    "--radius-md": "6px",
    "--radius-lg": "8px",
    "--shadow-float": "0 1px 2px 0 #1c1d210d, 0 4px 12px -4px #1c1d2114",
    "--shadow-notice": "0 2px 6px -2px #1c1d210f, 0 8px 20px -6px #1c1d211c",
    "--shadow-raised": "0 12px 32px -8px #1c1d2124, 0 2px 8px -2px #1c1d2114",
    "--scrim": "#1c1d2199",
    "--focus-halo": "#26272d33",
    "--space-section": "2rem",
    "--space-block": ".75rem",
    "--space-inline": ".5rem",
    "--row-h": "2.25rem",
    "--nav-width": "13rem",
    "--chart-1": "#2a6fc9",
    "--chart-2": "#c4531f",
    "--chart-3": "#0f8a66",
    "--chart-4": "#6a4fc4",
    "--chart-5": "#c2477f",
    "--chart-6": "#9a6b00",
    "--chart-7": "#007a9e",
    "--chart-8": "#4f7d12",
    "--chart-reference": "#666871",
    "--chart-h-sm": "7.5rem",
    "--chart-h-md": "11rem",
    "--chart-h-lg": "15rem",
  },
  dark: {
    "--bg-frame": "#111113",
    "--bg-canvas": "#18181b",
    "--bg-surface": "#1f1f23",
    "--bg-raised": "#26262b",
    "--bg-sunken": "#202024",
    "--fill-strong": "#4b4b54",
    "--fill-open": "#2b2b32",
    "--border-subtle": "#3d3d45",
    "--border-strong": "#3d3d45",
    "--border-hover": "#4b4b54",
    "--border-control": "#3d3d45",
    "--font-sans": "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', sans-serif",
    "--font-mono": "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    "--ease": "cubic-bezier(.2, .8, .2, 1)",
    "--dur-1": "120ms",
    "--dur-2": "200ms",
    "--duration-instant": "80ms",
    "--duration-quick": "120ms",
    "--duration-standard": "200ms",
    "--duration-deliberate": "320ms",
    "--ease-enter": "cubic-bezier(.2, .8, .2, 1)",
    "--ease-exit": "cubic-bezier(.4, 0, 1, 1)",
    "--ease-move": "cubic-bezier(.2, 0, 0, 1)",
    "--ease-emphasis": "cubic-bezier(.05, .7, .1, 1)",
    "--fg": "#ececf0",
    "--fg-muted": "#a6a7b0",
    "--fg-faint": "#92939d",
    "--accent": "#dedee3",
    "--accent-fg": "#141416",
    "--accent-weak": "#2b2b32",
    "--link": "#8b8ec2",
    "--action": "#f4f4f6",
    "--action-fg": "#18181b",
    "--tone-success-fg": "#79c89f",
    "--tone-success-bg": "#16301f",
    "--tone-success-border": "#3d3d45",
    "--tone-warning-fg": "#e0b169",
    "--tone-warning-bg": "#2f2718",
    "--tone-warning-border": "#3d3d45",
    "--tone-danger-fg": "#e8938b",
    "--tone-danger-bg": "#331e1c",
    "--tone-danger-border": "#5b3630",
    "--tone-info-fg": "#8fb8e3",
    "--tone-info-bg": "#1a2635",
    "--tone-info-border": "#3d3d45",
    "--tone-violet-fg": "#b9a6ee",
    "--tone-violet-bg": "#251f36",
    "--tone-violet-border": "#3d3d45",
    "--tone-neutral-fg": "#a6a7b0",
    "--tone-neutral-bg": "#26262b",
    "--tone-neutral-border": "#3d3d45",
    "--bg-console": "#18191c",
    "--fg-console": "#e6e7ea",
    "--fg-console-dim": "#a8a9b0",
    "--fg-console-faint": "#86888f",
    "--radius-sm": "3px",
    "--radius-md": "6px",
    "--radius-lg": "8px",
    "--shadow-float": "0 1px 2px 0 #00000040, 0 4px 12px -4px #00000059",
    "--shadow-notice": "0 2px 6px -2px #0000004d, 0 8px 20px -6px #00000066",
    "--shadow-raised": "0 12px 32px -8px #00000070, 0 2px 8px -2px #00000050",
    "--scrim": "#000000b8",
    "--focus-halo": "#dedee340",
    "--space-section": "2rem",
    "--space-block": ".75rem",
    "--space-inline": ".5rem",
    "--row-h": "2.25rem",
    "--nav-width": "13rem",
    "--chart-1": "#5b95e6",
    "--chart-2": "#e0703a",
    "--chart-3": "#2aa57e",
    "--chart-4": "#9580ea",
    "--chart-5": "#d9609a",
    "--chart-6": "#b58900",
    "--chart-7": "#2fa3c2",
    "--chart-8": "#6fa53a",
    "--chart-reference": "#92939d",
    "--chart-h-sm": "7.5rem",
    "--chart-h-md": "11rem",
    "--chart-h-lg": "15rem",
  },
};
