#!/usr/bin/env node
/**
 * Proves verify:a11y catches what it claims to. Each plant copies the built site to a temp directory,
 * breaks one thing in the bundle (an exact, single match, or the plant itself fails) and runs the gate
 * against the copy; the gate must exit non-zero, and the line that names the break is printed.
 *
 *   p1  the toast picture on a docs page loses `inert`, so its Dismiss button is a live tab stop
 *   p2  SearchSelect's search input loses its name
 *   p3  an off Switch's border drops from the control edge to the hairline edge (non-text contrast)
 *   p4  the header search's result count is no longer a live region
 *   q1  a menu pick hands focus back to the trigger, then something blurs it a moment later
 *   q2  a SidePanel loses `aria-modal`
 *   q3  a Modal loses its name (`aria-labelledby`)
 *   q4  muted text drops under 4.5:1 (stylesheet)
 *   q5  the Try it controls grid stays three columns at 320 px
 *   q6  a SegmentedControl's segments stop wrapping
 *   q7  a list row's title button gets a second button inside it
 *   q8  an unavailable menu row is named by its reason instead of its label
 *   q9  Listbox options lose `aria-selected`
 *   q10 the toast region stops being a live region
 *   n4  a modal's Tab trap is gone, so Tab walks out to the page behind
 *   n11 the Tab trap acts only when focus is on the first or last focusable element it finds (as it once did),
 *       so Tab leaves a dialog from a Toolbar or SegmentedControl at its edge
 *   n12 a modal no longer makes the page behind it inert
 *   n13 the skip link's Enter moves focus nowhere
 *   n6  the site's <main> landmark becomes a div
 *   n7  the chip list loses its marker (its flow is skipped) while a disabled Listbox turns enabled
 *       (one more flow elsewhere): the walk is checked by id, so the gain cannot hide the loss
 *   n8  dark muted text drops under 4.5:1 at phone width only (stylesheet)
 *   n9  the global reduced-motion rule is emptied (stylesheet)
 *   n10 the site ignores a dark system setting, so the dark draws are light
 *
 *   g1  a modal leaves `inert` on the page when it closes
 *   g2  the kit's announcer is made inert with the rest of the page
 *   g3  a modal opens with focus on its panel although it holds a Tab stop
 *   g4  the skip link moves focus to the header search, not the main content
 *   g5  the ancestors of a modal are not walked: what sits beside it in them stays live
 *   g6  `<main>` is not walked: the page content beside an inline modal stays live
 *   g7  stacked modals: the first to close frees the page whatever the count (the watch puts it back, but it flaps)
 *   g8  nothing behind a modal is said through the announcer
 *   g9  content that renders behind an open modal later (browser Back, a late banner at the top of <body>) is not made inert
 *   g10 Tab in a dialog opened from a popover closes the popover (and the dialog with it)
 *   g11 popups are not layers: Escape in a list or menu inside a dialog closes the dialog
 *   g12 a modal rendered in a spaced parent (a popover panel) leaves a strip of the window undimmed
 *   g13 the inert watch has no `subtree`: content mounted inside the page beside an inline modal stays live
 *   g14 a modal's layer effect depends on `onClose` again: a re-render puts it back on top of the stack, so
 *       Escape in Notify (after ticking its checkbox) closes the dialog under it
 *   g15 a modal opens without taking focus: the dialogs part names it instead of passing over it
 *   g16 a closed modal ignores an opener inside another modal: the middle of three dialogs closes onto the wrong element
 *   gpA inert the page writes behind a modal is not handed back, so the close undoes it
 *   gpB the kit puts its inert back with a raw write, which its watches read as the page's: still inert after close
 *
 * Script plants (`s…`) break the gate script itself, in a copy beside the site's packages:
 *
 *   s1  the "dialogs on every route" part is emptied (returns no problems and walks nothing)
 *   s2  the "dialogs on every route" part presses buttons but never sees a modal open
 *   gs3 the dialogs part loses its Tab-cycle check (the fixture's known stop count is not met)
 *   gs4 the dialogs part loses its focus-return check (the fixture's known button is not read back)
 *
 * Scope plants (`e…`) set `$STRATA_A11Y_ONLY` to a value that names nothing, or an unknown part or section:
 * the gate must stop with a non-zero exit and say why, not walk nothing and pass.
 *
 * A plant with `also` makes each of its further breaks too; every one must match exactly once.
 *
 * Kit plants (`k…`) break one line of the kit's source in a copy of the package and run its kit suite there:
 * a test whose name matches the plant's `expect` must fail.
 *
 *   k1  inert is not removed on close            k2  the announcer is made inert
 *   k3  initial focus on the panel               k6  <main> is not walked
 *   k7  the inert ref count is ignored           k8  nothing is said through the announcer
 *   k9  no watch on the page behind a modal      k10 popups are not layers (Escape)
 *   k11 the Popover takes Tab from a dialog in it k12 an out-of-order close drops its opener
 *   k13 a modal's scrim takes its parent's spacing
 *   k14 a modal's layer effect depends on `onClose` (a re-render moves it on top)
 *   k15 inert the page writes during a modal is not handed back (removed on close)
 *   k16 the mirror says a region's whole textContent (control labels run in)
 *   k17 `land()` accepts `<body>`             k18 the assertive announcer region is role=status
 *   k19 ContextMenu Escape without the top-layer check
 *   k20 the inert watch has no `subtree`
 *   k21 a raw re-mark (not through `kitInert`)    k22 ownership by value (only `inert=""` handed back)
 *   k23..k25 Escape / onOpenChange / onDismiss from the first render
 *   k26 the mirror joins text nodes with nothing  k27 a Popover re-registers its listeners
 *   k28/k29 `walk()` marks a layer over the modal, or a branch holding one, whole
 *   k30 the kit's own writes read back as the page's  k31 `land()` trusts a focus that never arrived
 *   k32 no `split`   k33 no `coveredFor`   k34 no deferral for a lower modal closing in the same commit
 *   k35 the release skips the page's last writes   k36 no drain when a modal opens
 *   k37 a closed modal ignores an opener in another modal   k38 the model test catches k28
 *   k39 a Sheet sliding out not inert             k40 placeholder parts / leaving toasts not inert
 *
 * A plant with `only` runs just the gate parts it touches (`$STRATA_A11Y_ONLY`: a sweep, an overlays section,
 * the motion pages); a kit plant's `tests` names the kit test files its break is named in.
 *
 * Speed: each gate run stops at the first problem its plant's `expect` names (`$STRATA_A11Y_FAILFAST`); a
 * missed plant finds none and runs its scope in full. One Chromium (`launchServer`) serves every gate run,
 * and one HTTP server serves every plant's copy of the site, each at its own `<id>.localhost` host.
 *
 * Run after `npm run build`. Usage: node scripts/verify-a11y-selftest.mjs
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { serveFile } from './site-walk.mjs';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(HERE, '../dist');
const KIT = resolve(HERE, '../../packages/strata');
const ROOT = resolve(HERE, '../..');
const VITEST = [join(KIT, 'node_modules/vitest/vitest.mjs'), join(ROOT, 'node_modules/vitest/vitest.mjs')].find((f) => existsSync(f));
if (!existsSync(join(DIST, 'index.html'))) { console.error(`${DIST} is missing: run \`npm run build\` first.`); process.exit(2); }

const PLANTS = [
  {
    id: 'p1', what: 'toast picture without inert', only: '320-dark',
    find: /("aria-hidden":!0),inert:"",(children:[\w$]+\.jsx\([\w$]+,\{toast:)/g, to: '$1,$2',
    expect: /tab stop|focusable|inert|aria-hidden|live region/i,
  },
  {
    id: 'p2', what: 'search input without a name', only: 'overlays-light/search-select',
    find: /"aria-label":[\w$]+\?`Search \$\{[\w$]+\.toLowerCase\(\)\}`:[^,]+,/g, to: '',
    expect: /search input|no name|label|aria-input-field-name/i,
  },
  {
    id: 'p3', what: 'off Switch on the hairline border', only: 'overlays-light/listbox',
    find: /bg-accent border-accent":"bg-panel border-edge-control"/g, to: 'bg-accent border-accent":"bg-panel border-edge"',
    expect: /switch|3:1|contrast/i,
  },
  {
    id: 'p4', what: 'search count not a live region', only: 'overlays-light/search',
    find: /role:"status",(className:"sr-only","data-search-status":!0,)/g, to: '$1',
    expect: /header search/i,
  },
  {
    id: 'q1', what: 'focus blurred just after a menu pick', only: 'overlays-light/menus',
    find: /(role:"menuitem",disabled:[\w$]+,"aria-keyshortcuts":[^{}]*?,onClick:)([\w$]+),/g,
    to: '$1(...z)=>{$2(...z);setTimeout(()=>{const a=document.activeElement;a&&a.getAttribute("aria-haspopup")==="menu"&&a.blur()},0)},',
    expect: /after picking/i,
  },
  {
    id: 'q2', what: 'SidePanel without aria-modal', only: 'overlays-dark/dialogs',
    find: /(role:"dialog"),"aria-modal":"true",("aria-labelledby":[\w$]+,"aria-describedby":[\w$]+\?[\w$]+:void 0,tabIndex:-1,className:`side-panel)/g, to: '$1,$2',
    expect: /not modal/i,
  },
  {
    id: 'q3', what: 'Modal without a name', only: 'overlays-dark/dialogs',
    find: /(role:"dialog","aria-modal":"true",)"aria-labelledby":[\w$]+,("aria-describedby":[\w$]+,tabIndex:-1,"data-elevation":"raised","data-motion":"dialog",className:`flex max-h-\[88vh\])/g, to: '$1$2',
    expect: /no name|aria-dialog-name/i,
  },
  {
    id: 'q4', what: 'muted text under 4.5:1', file: '.css', only: '320-light',
    find: /--fg-muted: #5a5c65/g, to: '--fg-muted: #777983',
    expect: /contrast/i,
  },
  {
    id: 'q5', what: 'Try it grid fixed at three columns', only: '320-light',
    find: /"grid grid-cols-1 items-start gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3"/g, to: '"grid grid-cols-3 items-start gap-x-6 gap-y-3"',
    // At 320 px the squeezed controls fall under the 24 px target size.
    expect: /px wide|sideways|target-size/i,
  },
  {
    id: 'q6', what: 'SegmentedControl without flex-wrap', only: '320-dark',
    find: /`inline-flex flex-wrap items-center gap-0\.5 rounded-\[1rem\]/g, to: '`inline-flex items-center gap-0.5 rounded-[1rem]',
    expect: /segmented control runs past/i,
  },
  {
    id: 'q7', what: 'a button inside a list row title button', only: 'overlays-dark/dialogs',
    find: /([\w$]+)(\.jsx\("button",\{type:"button",onClick:[\w$]+\.onSelect,className:`\$\{[\w$]+\} hover:underline focus-visible:underline`,children:)([\w$]+\.title)\}/g,
    to: '$1$2[$3,$1.jsx("button",{type:"button","aria-label":"Pin",children:"*"})]}',
    expect: /nested-interactive|interactive/i,
  },
  {
    id: 'q8', what: 'unavailable menu row named by its reason', only: 'overlays-light/menus',
    find: /(role:"menuitem","aria-disabled":"true","aria-labelledby":)[\w$]+(,"aria-describedby":)([\w$]+),/g, to: '$1$3$2$3,',
    expect: /unavailable row/i,
  },
  {
    id: 'q9', what: 'Listbox options without aria-selected', only: 'overlays-dark/listbox',
    find: /role:"option","aria-selected":[\w$]+,/g, to: 'role:"option",',
    expect: /selected/i,
  },
  {
    id: 'q10', what: 'toast region not a live region', only: '1280-dark',
    find: /role:([\w$]+)\?"status":void 0,"aria-live":\1\?"polite":void 0,/g, to: 'role:void 0,"aria-live":void 0,',
    expect: /live region/i,
  },
  {
    id: 'n4', what: 'no Tab trap in a modal', only: 'overlays-dark/dialogs',
    find: /\.key!=="Tab"\|\|([\w$]+)\.defaultPrevented\|\|/g, to: '.key!=="Tab"||!0||$1.defaultPrevented||',
    expect: /took focus out of the dialog/i,
  },
  {
    // The trap as it was: it acts only when focus is on the first or last focusable element it finds and lets
    // the browser step otherwise, so a Toolbar or SegmentedControl at an edge (one stop, not the element the
    // trap looks for) lets Tab out.
    id: 'n11', what: 'the Tab trap acts only at its own idea of the first and last element', only: 'overlays-dark/dialogs',
    find: /\(([\w$]+)\.preventDefault\(\),\(([\w$]+)\(([\w$]+),([\w$]+),\1\.shiftKey\)\?\?\3\)\.focus\(\)\)/g,
    to: '(()=>{const L=[...$3.querySelectorAll(\'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])\')];if(!L.length){$1.preventDefault();$3.focus();return}const F=L[0],Z=L[L.length-1];$1.shiftKey&&$4===F?($1.preventDefault(),Z.focus()):!$1.shiftKey&&$4===Z&&($1.preventDefault(),F.focus())})()',
    expect: /took focus out of the dialog/i,
  },
  {
    id: 'n12', what: 'a modal leaves the page behind it live', only: 'overlays-dark/dialogs',
    find: /([\w$]+)\?([\w$]+)\.setAttribute\("inert",([\w$]+)\):\2\.removeAttribute\("inert"\)/g, to: '$1?$2.setAttribute("data-was-inert",""):$2.removeAttribute("inert")',
    expect: /are not inert/i,
  },
  {
    id: 'n13', what: 'the skip link moves focus nowhere', only: 'overlays-light/skip-link',
    find: /onClick:([\w$]+)=>\{var ([\w$]+);\1\.preventDefault\(\),\(\2=document\.getElementById\("main-content"\)\)==null\|\|\2\.focus\(\)\}/g, to: 'onClick:$1=>{$1.preventDefault()}',
    expect: /skip link left focus/i,
  },
  {
    id: 'n6', what: 'the site main is a div', only: '320-dark',
    find: /jsxs\("main",\{id:"main-content",tabIndex:-1,className:"relative min-w-0/g, to: 'jsxs("div",{id:"main-content",tabIndex:-1,className:"relative min-w-0',
    expect: /<main> landmark/i,
  },
  {
    id: 'n7', what: 'chip flow lost while a Listbox flow is gained', only: 'overlays-light',
    find: /"data-chips":!0,/g, to: '',
    also: [{ find: /disabled:!0,(value:"eu",onChange:\(\)=>\{\},ariaLabel:"Region",)/g, to: '$1' }],
    expect: /not walked: light flow #\/search-select chips/i,
  },
  {
    id: 'n8', what: 'dark muted text under 4.5:1 at 320 px', file: '.css', only: '320-dark',
    find: /@media \(prefers-reduced-motion: reduce\)\{\*,\*:before,\*:after\{/g, to: '@media (max-width:640px){.dark{--fg-muted:#55575f}}$&',
    expect: /^\s*320 dark .*contrast/i,
  },
  {
    id: 'n9', what: 'no global reduced-motion rule', file: '.css', only: 'motion',
    find: /(@media \(prefers-reduced-motion: reduce\)\{\*,\*:before,\*:after\{)[^}]*\}/g, to: '$1}',
    expect: /reduced motion .* still move/i,
  },
  {
    id: 'n10', what: 'dark system setting ignored', only: '320-dark',
    find: /([\w$]+)=\(\)=>typeof matchMedia=="function"&&matchMedia\(([\w$]+)\)\.matches/g, to: '$1=()=>!1',
    expect: /did not draw in dark/i,
  },
  {
    id: 'g1', what: 'inert left on the page when a modal closes', only: 'overlays-dark/dialogs',
    find: /([\w$]+)\?([\w$]+)\.setAttribute\("inert",([\w$]+)\):\2\.removeAttribute\("inert"\)/g, to: '$1?$2.setAttribute("inert",$3):0',
    expect: /still inert/i,
  },
  {
    id: 'g2', what: 'the announcer made inert', only: 'overlays-light/back',
    find: /if\(!\(([\w$]+)===([\w$]+)\|\|\1\.hasAttribute\(([\w$]+)\)\|\|/g, to: 'if(!($1===$2||',
    expect: /announcer is inert/i,
  },
  {
    id: 'g3', what: 'initial focus on the panel', only: 'overlays-dark/dialogs',
    find: /return\(([\w$]+)=([\w$]+)\(([\w$]+)\)\?\?\3\)==null\|\|\1\.focus\(\)/g, to: 'return($1=$3)==null||$1.focus()',
    expect: /not a Tab stop/i,
  },
  {
    id: 'g4', what: 'the skip link moves focus to the header search', only: 'overlays-light/skip-link',
    find: /\(([\w$]+)=document\.getElementById\("main-content"\)\)==null\|\|\1\.focus\(\)\},className:"sr-only/g,
    to: '($1=document.querySelector("[data-site-search] input"))==null||$1.focus()},className:"sr-only',
    expect: /skip link/i,
  },
  {
    id: 'g5', what: 'the ancestors of a modal not walked', only: 'overlays-dark/dialogs',
    find: /if\(([\w$]+)\.contains\(([\w$]+)\)\)\{([\w$]+)\(\1,([\w$]+)\);continue\}/g, to: 'if($1.contains($2)){continue}',
    expect: /controls outside it are not inert|accessibility-tree nodes outside/i,
  },
  {
    id: 'g6', what: '<main> not walked', only: 'overlays-dark/dialogs',
    find: /if\(([\w$]+)\.contains\(([\w$]+)\)\)\{([\w$]+)\(\1,([\w$]+)\);continue\}/g, to: 'if($1.contains($2)){$1.tagName!=="MAIN"&&$3($1,$4);continue}',
    expect: /controls outside it are not inert|accessibility-tree nodes outside/i,
  },
  {
    id: 'g7', what: 'the inert ref count ignored', only: 'overlays-light/drawer-confirm',
    find: /if\(([\w$]+)>0\)\{([\w$]+)\.set\(([\w$]+),\1\);continue\}/g, to: '',
    expect: /after the confirm over the drawer closed/i,
  },
  {
    id: 'g8', what: 'nothing said through the announcer', only: 'overlays-light/back',
    find: /attributeFilter:\["inert"\]\}\),([\w$]+)\.add\(([\w$]+)\)\),([\w$]+)\(\),\(\)=>\{/g, to: 'attributeFilter:["inert"]}),$1.add($2)),()=>{',
    expect: /not said through the announcer/i,
  },
  {
    id: 'g9', what: 'no watch on the page behind a modal', only: 'overlays-light/back',
    find: /([\w$]+)&&\(\1\.observer\.observe\(document\.body,\{childList:!0,subtree:!0,attributes:!0,attributeFilter:\["inert"\]\}\),([\w$]+)\.add\(\1\)\)/g, to: '0',
    expect: /after browser Back behind the delete confirm, \d+ (controls|accessibility-tree)/i,
  },
  {
    id: 'g10', what: 'the Popover takes Tab from a dialog in it', only: 'overlays-light/from-popup',
    find: /if\(([\w$]+)&&\1!==([\w$]+)\.current&&\2\.current\.contains\(\1\)\)return;/g, to: '',
    expect: /dialog opened from a popover|from a popover.*took focus out|#\/dialog from a popover/i,
  },
  {
    id: 'g11', what: 'popups are not layers', only: 'overlays-light/from-popup',
    find: /\{if\(([\w$]+)\)return ([\w$]+)\.push\(([\w$]+)\),\(\)=>\{const ([\w$]+)=\2\.lastIndexOf\(\3\)/g, to: '{if($1)return()=>{const $4=$2.lastIndexOf($3)',
    expect: /Escape in the \w+ inside the dialog/i,
  },
  {
    id: 'g12', what: "a modal's scrim takes its parent's spacing", only: 'overlays-light/from-popup',
    find: /bg-scrim px-4",style:\{margin:0\}/g, to: 'bg-scrim px-4"',
    expect: /scrim that does not cover the window/i,
  },
  {
    id: 'g13', what: 'the inert watch without subtree', only: 'overlays-light/late-inline',
    find: /(observe\(document\.body,\{childList:!0,)subtree:!0,(attributes:!0,attributeFilter:\["inert"\]\}\))/g, to: '$1$2',
    expect: /beside an inline modal after it opened is not inert/i,
  },
  {
    id: 'g14', what: "a modal's layer effect depends on onClose", only: 'overlays-light/from-popup',
    find: /(\.stopPropagation\(\),([\w$]+)\.current\(\)\}\}[\s\S]{0,700}?[\w$]+\.splice\([\w$]+,1\)\}\},\[)([\w$]+,[\w$]+,[\w$]+)\]/g, to: '$1$3,$2.current]',
    expect: /after ticking "Email them a link", Escape/i,
  },
  {
    // A modal that opens and never takes focus: the dialogs part must name it, not pass over it as no modal.
    id: 'g15', what: 'a modal opens without taking focus', only: 'dialogs',
    find: /return\(([\w$]+)=([\w$]+)\(([\w$]+)\)\?\?\3\)==null\|\|\1\.focus\(\),\(\)=>/g, to: 'return 0,()=>',
    expect: /opened a modal dialog that did not take focus/i,
  },
  {
    // A closed modal skips focus inside another modal when it tracks its opener (as it did): the middle of three
    // dialogs, opened from a button in the bottom one, closes onto the wrong element.
    id: 'g16', what: 'a closed modal does not track an opener inside another modal', only: 'overlays-light/three-layers',
    find: /!([\w$]+)\|\|([\w$]+)\.current&&\1\.closest\('\[role="dialog"\], \[data-popover-layer\]'\)\|\|\(([\w$]+)\.current=\1\)/g,
    to: `!$1||$1.closest($2.current?'[role="dialog"], [data-popover-layer]':'[aria-modal="true"]')||($3.current=$1)`,
    expect: /three deep/i,
  },
  {
    // The page's own inert, written while a modal is open, is never handed back: the close takes it off.
    id: 'gpA', what: 'inert the page writes during a modal is not handed back', only: 'overlays-light/page-inert',
    find: /if\(([\w$]+)\.hasAttribute\("inert"\)\)\{([\w$]+)&&([\w$]+)\(\1\);continue\}/g, to: 'if($1.hasAttribute("inert")){continue}',
    expect: /page-inert.*(the page's inert|undone)/i,
  },
  {
    // The kit puts its inert back with a raw write: its own watches read it as the page's and keep it after close.
    id: 'gpB', what: "the kit re-marks with a raw write, read back as the page's", only: 'overlays-light/page-inert',
    find: /([\w$]+)\(([\w$]+)\)\?([\w$]+)\(\2\):([\w$]+)\(\2,!0\);continue\}/g, to: '$1($2)?$3($2):$2.setAttribute("inert","");continue}',
    expect: /page-inert.*(still inert|left inert)/i,
  },
];

// Plants in the gate script: each runs a broken copy of verify-a11y.mjs (beside the site's packages, so its
// imports resolve) against the real build.
const SCRIPT_PLANTS = [
  {
    id: 's1', what: 'the dialogs-on-every-route part emptied', only: 'dialogs',
    find: /(async function dialogsEverywhere\(browser\) \{\n)/g, to: '$1  return [];\n',
    expect: /not walked: light dialog|dialogs on every route: pressed 0/i,
  },
  {
    id: 's2', what: 'the dialogs-on-every-route part never sees a modal', only: 'dialogs',
    find: /const modal = await page\.evaluate\(\(sel\) => !!document\.querySelector\(sel\), MODAL\);/g, to: 'const modal = false && await page.evaluate((sel) => !!document.querySelector(sel), MODAL);',
    expect: /opened no modal on its fixture page/i,
  },
  {
    id: 'gs3', what: 'the dialogs part loses its Tab-cycle check', only: 'dialogs',
    find: /const cycle = await tabCycle\(page, \{ where, label, fail, desc \}\);/g, to: 'const cycle = null;',
    expect: /the cycle check did not run/i,
  },
  {
    id: 'gs4', what: 'the dialogs part loses its focus-return check', only: 'dialogs',
    find: /const back = await page\.waitForFunction\(\(e\) => document\.activeElement === e, handle, \{ timeout: 2000 \}\)\.then\(\(\) => desc\(\), \(\) => null\);/g, to: 'const back = true;',
    expect: /the focus-return check did not run/i,
  },
  {
    // Between presses the page is set to its own hash again, which draws nothing: on a page where one press
    // changes the later buttons (the editor's Table puts the caret in a table, which turns off Table and
    // Divider), the walk presses fewer buttons than the manifest counted.
    id: 's8', what: 'the dialogs part stops drawing the page afresh between presses', only: 'dialogs',
    find: /if \(i\) await redraw\(page, route\);/g, to: 'if (i) await go(page, route);',
    expect: /dialogs on every route: pressed \d+ preview buttons on #\/(action|geo-map|markdown-editor)/i,
  },
  // Plants in the allowlist the gate reads (`list` rewrites the copy beside the script): the serious findings
  // kept at 320 (`desktopOnly`) are kept element by element, at 320 only, for target-size only.
  {
    id: 's5', what: 'an element kept at 320 is dropped from desktopOnly, so it fails again', only: '320-light',
    list: (j) => { j.desktopOnly['target-size'].where = j.desktopOnly['target-size'].where.filter((w) => !w.startsWith('320 light #/date-input ::')); },
    expect: /320 light #\/date-input: axe serious target-size.*year/i,
  },
  {
    id: 's6', what: 'desktopOnly lists a rule other than target-size', only: '320-light',
    list: (j) => { j.desktopOnly['label-content-name-mismatch'] = { impact: 'serious', why: 'planted', where: ['320 light #/time-range-picker :: example "examples/time-range-picker/01-step-and-refresh.tsx" button "Last 1 hour UTC"'] }; },
    expect: /desktopOnly lists label-content-name-mismatch/i,
  },
  {
    id: 's7', what: 'desktopOnly keeps an element at 1280', only: '320-light',
    list: (j) => { j.desktopOnly['target-size'].where.push(j.desktopOnly['target-size'].where[0].replace(/^320 /, '1280 ')); },
    expect: /is not one element at a 320 draw/i,
  },
];

// `$STRATA_A11Y_ONLY` values that must stop the gate (exit 2) before it walks anything.
const SCOPE_PLANTS = [
  { id: 'e1', what: 'an empty scope', value: '', expect: /names no part/ },
  { id: 'e2', what: 'a scope of commas and spaces', value: ' , ,', expect: /names no part/ },
  { id: 'e3', what: 'an unknown section', value: 'overlays-light/bogus', expect: /no section "bogus"/ },
  { id: 'e4', what: 'an unknown part', value: 'bogus', expect: /no part "bogus"/ },
  { id: 'e5', what: 'a light-only section in dark', value: 'overlays-dark/back', expect: /no section "back" in overlays-dark/ },
];

const U = 'src/kit/useDialogFocus.ts';
const S3 = 'src/kit/useDialogFocus.stack3';
const KIT_PLANTS = [
  { id: 'k1', tests: 'src/kit/useDialogFocus', what: 'inert not removed on close', file: U, find: "if (on) el.setAttribute('inert', KIT_INERT); else el.removeAttribute('inert');", to: "if (on) el.setAttribute('inert', KIT_INERT);", expect: /undoes it on close|frees it|nothing is inert|toHaveLength\(0\)/i },
  { id: 'k2', tests: 'src/kit/useDialogFocus', what: 'the announcer made inert', file: U, find: 'if (child === overlay || child.hasAttribute(ANNOUNCER) || SKIP_TAGS', to: 'if (child === overlay || SKIP_TAGS', expect: /announcer/i },
  { id: 'k3', tests: 'src/kit/Dialog.cancelFocus', what: 'initial focus on the panel', file: U, find: '(initialFocusTarget(panel) ?? panel)?.focus();', to: 'panel?.focus();', expect: /focus|starts in/i },
  { id: 'k6', tests: 'src/kit/useDialogFocus.layers', what: '<main> not walked', file: U, find: 'if (child.contains(overlay)) { walk(child, roots); continue; }', to: "if (child.contains(overlay)) { if (child.tagName !== 'MAIN') walk(child, roots); continue; }", expect: /main included/i },
  { id: 'k7', tests: 'src/kit/useDialogFocus.layers', what: 'the inert ref count ignored', file: U, find: 'if (n > 0) { inertHeld.set(el, n); continue; }', to: '', expect: /stacked modals|a confirm over a drawer|marks the page twice/i },
  { id: 'k8', tests: 'src/kit/useDialogFocus.layers', what: 'nothing said through the announcer', file: U, find: '  startMirror();\n', to: '\n', expect: /says through the announcer/i },
  { id: 'k9', tests: 'src/kit/useDialogFocus.layers', what: 'no watch on the page behind a modal', file: U, find: "const watch: InertWatch | null = typeof MutationObserver === 'function' ?", to: 'const watch: InertWatch | null = false ?', expect: /as it changes behind the modal/i },
  { id: 'k10', tests: 'src/kit/useDialogFocus.layers', what: 'popups are not layers', file: U, find: '    overlayStack.push(layer);\n', to: '\n', expect: /closes the popup only|closes it only/i },
  { id: 'k11', tests: 'src/kit/useDialogFocus.layers', what: 'the Popover takes Tab from a dialog in it', file: 'src/kit/Popover.tsx', find: 'if (nested && nested !== panelRef.current && panelRef.current.contains(nested)) return;', to: '', expect: /Dialog opened from a Popover/i },
  { id: 'k12', tests: 'src/kit/useDialogFocus.layers', what: 'an out-of-order close drops its opener', file: U, find: 'if (!r?.isConnected || (panel && panel.contains(r))) l.restore!.current = target;', to: '', expect: /underneath first/i },
  { id: 'k13', tests: 'src/kit/leftovers24.kit', what: "a modal's scrim takes its parent's spacing", file: 'src/kit/Modal.tsx', find: '      style={{ margin: 0 }}\n', to: '', expect: /keeps margin 0/i },
  { id: 'k14', tests: 'src/kit/useDialogFocus.rerender', what: "a modal's layer effect depends on onClose", file: U, find: '    // Pushed once per open and popped once per close: nothing that changes from render to render is here.\n  }, [open, panelRef, me]);', to: '  }, [open, onCloseRef.current, panelRef, me]);', expect: /after a re-render|stacked modals in one component|confirm over a Drawer/i },
  { id: 'k15', tests: 'src/kit/useDialogFocus.rerender', what: 'inert the page writes during a modal is not handed back', file: U, find: "if (el.hasAttribute('inert')) { if (mine) handBack(el); continue; }", to: "if (el.hasAttribute('inert')) continue;", expect: /stays after it closes|stays after both close/i },
  { id: 'k16', tests: 'src/kit/useDialogFocus.rerender', what: "the mirror says a region's whole textContent", file: U, find: 'parts.push({ region, text: spokenText(region) })', to: "parts.push({ region, text: region.textContent ?? '' })", expect: /without its controls/i },
  { id: 'k17', tests: 'src/kit/useDialogFocus.rerender', what: 'land() accepts <body>', file: U, find: 'const page = target === document.body || target === document.documentElement;', to: 'const page = false;', expect: /closes into main/i },
  { id: 'k18', tests: 'src/kit/useDialogFocus.rerender', what: 'the assertive announcer region is role=status', file: 'src/kit/announce.ts', find: "region.setAttribute('role', politeness === 'polite' ? 'status' : 'alert');", to: "region.setAttribute('role', 'status');", expect: /assertive region is an alert/i },
  { id: 'k19', tests: 'src/kit/useDialogFocus.rerender', what: 'ContextMenu Escape without the top-layer check', file: 'src/kit/Menu.tsx', find: "if (e.key === 'Escape' && isTop()) { e.preventDefault(); close(); }", to: "if (e.key === 'Escape') { e.preventDefault(); close(); }", expect: /over a context menu/i },
  { id: 'k20', tests: 'src/kit/useDialogFocus.layers', what: 'the inert watch has no subtree', file: U, find: "watch.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert'] });", to: "watch.observer.observe(document.body, { childList: true, attributes: true, attributeFilter: ['inert'] });", expect: /as it changes behind the modal/i },
  // The three-deep stack, callbacks from the latest render and identity ownership (k21..), each caught by a named test.
  { id: 'k21', tests: S3, what: 'the kit re-marks with a raw setAttribute (not through kitInert)', file: U, find: 'if (inOver(el)) handBack(el); else kitInert(el, true);', to: "if (inOver(el)) handBack(el); else el.setAttribute('inert', '');", expect: /takes the kit's inert off/i },
  { id: 'k22', tests: S3, what: 'ownership by value: only inert="" is handed back', file: U, find: "if (el.hasAttribute('inert')) { if (mine) handBack(el); continue; }", to: "if (el.hasAttribute('inert')) { if (mine && el.getAttribute('inert') === '') handBack(el); continue; }", expect: /inert="inert"|inert="true"/i },
  { id: 'k23', tests: S3, what: 'Escape calls the first render\'s onClose', file: U, find: '  onCloseRef.current = onClose;\n', to: '\n', expect: /onClose of the latest render/i },
  { id: 'k24', tests: S3, what: "a Popover's onOpenChange from the first render", file: 'src/kit/Popover.tsx', find: '  onOpenChange.current = held?.onOpenChange;\n', to: '\n', expect: /onOpenChange of the latest render/i },
  { id: 'k25', tests: S3, what: "a Flyout's onDismiss from the first render", file: 'src/kit/Flyout.tsx', find: '  dismissRef.current = onDismiss;\n', to: '\n', expect: /onDismiss of the latest render/i },
  { id: 'k26', tests: S3, what: 'the mirror joins text nodes with nothing', file: U, find: "return out.join(' ').replace(", to: "return out.join('').replace(", expect: /joins the text nodes/i },
  { id: 'k27', tests: S3, what: "a re-render registers a Popover's listeners again", file: 'src/kit/Popover.tsx', find: '  }, [controlled]);', to: '  }, [controlled, held?.onOpenChange]);', expect: /listeners again/i },
  { id: 'k28', tests: S3, what: 'walk() marks a layer opened over this modal', file: U, find: '      if (roots.some((r) => r.contains(child))) continue;\n', to: '\n', expect: /rendered in the page, opened from a drawer/i },
  { id: 'k29', tests: S3, what: 'walk() marks a branch that holds a layer over this modal whole', file: U, find: '      if (roots.some((r) => child.contains(r))) { splitBranches.add(child); walk(child, roots); continue; }\n', to: '\n', expect: /rendered in the page, opened from a drawer/i },
  { id: 'k30', tests: S3, what: "the kit's own writes are read back as the page's", file: U, find: '  for (const w of inertWatches) w.observer.takeRecords();\n', to: '\n', expect: /frees under a confirm|takes the kit's inert off/i },
  { id: 'k31', tests: S3, what: 'land() takes a panel focus never reached as landed', file: U, find: "  return !!at && panel.contains(at) && !at.closest('[inert]');", to: '  return true;', expect: /refuses focus/i },
  { id: 'k32', tests: S3, what: 'a layer over a modal in a branch it made inert whole is not freed (no split)', file: U, find: "    if (layer && parent.closest('[inert]')) { split(el, roots); return; }\n", to: '\n', expect: /rendered in the page, opened from a drawer/i },
  { id: 'k33', tests: S3, what: 'a branch freed under a confirm counts as covered by the confirm (no coveredFor)', file: U, find: '    if (coveredFor(parent)) return;', to: "    if (parent.closest('[inert]')) return;", expect: /frees under a confirm/i },
  { id: 'k34', tests: S3, what: 'land() does not wait for a lower modal closing in the same commit', file: U, find: '    if (!below[i].panel?.current?.isConnected) return;\n', to: '\n', expect: /closed in one commit/i },
  { id: 'k35', tests: S3, what: "the release does not read the page's last writes first", file: U, find: '      if (pending.length) take(pending);\n      watch.observer.disconnect();', to: '      watch.observer.disconnect();', expect: /same commit the modal closes in/i },
  { id: 'k36', tests: S3, what: 'a modal opening does not let the ones under it read the page first', file: U, find: '  // before this one takes focus (`consider`).\n  drainWatches();', to: '  // before this one takes focus (`consider`).', expect: /opens a second modal in the same commit/i },
  { id: 'k37', tests: S3, what: 'a closed modal does not track an opener inside another modal', file: U, find: "if (!target || (openRef.current && target.closest('[role=\"dialog\"], [data-popover-layer]'))) return;", to: "if (!target || target.closest(openRef.current ? '[role=\"dialog\"], [data-popover-layer]' : '[aria-modal=\"true\"]')) return;", expect: /three sibling modals: closing C/i },
  { id: 'k38', tests: 'src/kit/useDialogFocus.model', what: 'the randomized model catches walk() marking a layer over the modal', file: U, find: '      if (roots.some((r) => r.contains(child))) continue;\n', to: '\n', expect: /layer stack, against a model/i },
  { id: 'k39', tests: 'src/kit/borders-ticks-sheet', what: 'a Sheet sliding out is not inert (React 19 spread)', file: 'src/kit/Sheet.tsx', find: "toggleAttribute('inert', !open); }, [open, leaving]);", to: "toggleAttribute('inert', !open); }, [open]);", expect: /sliding out is inert/i },
  { id: 'k40', tests: 'src/kit/states', what: 'placeholder parts and leaving toasts not inert (React 19 spread)', file: 'src/kit/inert.ts', find: "  el?.setAttribute('inert', '');", to: '  void el;', expect: /inert placeholder parts/i },
];

const require = createRequire(import.meta.url);
function playwright() {
  for (const t of [process.env.STRATA_PLAYWRIGHT, 'playwright'].filter(Boolean)) { try { return require(t); } catch { /* next */ } }
  throw new Error('no Playwright found: run `npm install`, or set STRATA_PLAYWRIGHT');
}

// One server for every plant: `<id>.localhost` serves that plant's copy of the site. The site's assets are
// absolute (`/assets/…`), so each copy needs its own host, not a path prefix.
const sites = new Map();
const web = createServer((req, res) => {
  const dist = sites.get((req.headers.host ?? '').split('.')[0]);
  if (!dist) { res.writeHead(404); res.end(); return; }
  serveFile(dist, req, res);
});

function run(dist, plant, ws, script) {
  return new Promise((done) => {
    // A host name is lower case on the wire (`gpA` arrives as `gpa`).
    const host = plant.id.toLowerCase();
    sites.set(host, dist);
    const env = {
      ...process.env,
      STRATA_A11Y_DIST: dist,
      STRATA_A11Y_BASE_URL: `http://${host}.localhost:${web.address().port}/`,
      STRATA_A11Y_FAILFAST: plant.expect.source,
      STRATA_A11Y_FAILFAST_FLAGS: plant.expect.flags.replace('g', ''),
    };
    if (plant.only) env.STRATA_A11Y_ONLY = plant.only; else delete env.STRATA_A11Y_ONLY;
    if (ws) env.STRATA_A11Y_BROWSER_WS = ws;
    const child = spawn(process.execPath, [script ?? join(HERE, 'verify-a11y.mjs')], { env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => { sites.delete(host); done({ code, out }); });
  });
}

/** Runs a command; resolves with its exit code and output. */
function exec(cmd, args, cwd, limitMs) {
  return new Promise((done) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, CI: '1' } });
    let out = '';
    // A plant that makes the suite hang is a plant the suite does not name: stop it and say so.
    const stop = setTimeout(() => { out += `\nstopped after ${limitMs / 1000}s\n`; child.kill('SIGKILL'); }, limitMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => { clearTimeout(stop); done({ code: code ?? 1, out }); });
  });
}

// A scoped gate run holds one or two browser contexts, so eight run at a time.
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

/** A gate run with a plant in place must exit non-zero with a problem line that names the plant. */
function judge(plant, code, out, secs) {
  const lines = out.split('\n').filter((l) => /^\s{2}\S/.test(l) && !/^\s+\(/.test(l));
  const named = lines.filter((l) => plant.expect.test(l));
  if (code === 0) return { plant, ok: false, why: `the gate passed with the plant in place (${secs}s)` };
  // Failing for some other reason is not catching the plant: a line must name it.
  if (!named.length) return { plant, ok: false, why: `exit ${code}, but no line names the plant (${secs}s): ${lines.slice(0, 2).map((l) => l.trim()).join(' / ')}` };
  return { plant, ok: true, why: `exit ${code} in ${secs}s (${plant.only ?? 'the whole gate'}); ${named.slice(0, 2).map((l) => l.trim()).join(' / ')}` };
}

async function gatePlant(plant, ws) {
  const dir = mkdtempSync(join(tmpdir(), `strata-a11y-${plant.id}-`));
  try {
    cpSync(DIST, dir, { recursive: true });
    const assets = join(dir, 'assets');
    for (const [k, part] of [plant, ...(plant.also ?? [])].entries()) {
      let hits = 0;
      for (const f of readdirSync(assets).filter((n) => n.endsWith(part.file ?? plant.file ?? '.js'))) {
        const src = readFileSync(join(assets, f), 'utf8');
        const n = (src.match(part.find) || []).length;
        if (n) { hits += n; writeFileSync(join(assets, f), src.replace(part.find, part.to)); }
      }
      if (hits !== 1) return { plant, ok: false, why: `the plant${k ? `'s break ${k + 1}` : ''} matched ${hits} times in the bundle, not once; update its pattern` };
    }
    const t = Date.now();
    const { code, out } = await run(dir, plant, ws);
    return judge(plant, code, out, Math.round((Date.now() - t) / 1000));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** A broken copy of the gate script, run against the real build; a line must name the break. */
async function scriptPlant(plant, ws) {
  const cache = join(ROOT, 'node_modules/.cache');
  mkdirSync(cache, { recursive: true });
  const dir = mkdtempSync(join(cache, `strata-a11y-${plant.id}-`));
  try {
    // The lists it reads, and the module it imports its file server from.
    for (const f of ['a11y-allowlist.json', 'a11y-expected.json', 'site-walk.mjs']) cpSync(join(HERE, f), join(dir, f));
    const src = readFileSync(join(HERE, 'verify-a11y.mjs'), 'utf8');
    const script = join(dir, 'verify-a11y.mjs');
    if (plant.list) {
      // An allowlist plant: the script as it is, the list beside it changed.
      const list = JSON.parse(readFileSync(join(HERE, 'a11y-allowlist.json'), 'utf8'));
      if (!list.desktopOnly?.['target-size']?.where?.length) return { plant, ok: false, why: 'a11y-allowlist.json has no desktopOnly target-size list to plant in' };
      plant.list(list);
      writeFileSync(join(dir, 'a11y-allowlist.json'), `${JSON.stringify(list, null, 2)}\n`);
      writeFileSync(script, src);
    } else {
      const n = (src.match(plant.find) || []).length;
      if (n !== 1) return { plant, ok: false, why: `the plant matched ${n} times in verify-a11y.mjs, not once; update its pattern` };
      writeFileSync(script, src.replace(plant.find, plant.to));
    }
    const t = Date.now();
    const { code, out } = await run(DIST, plant, ws, script);
    return judge(plant, code, out, Math.round((Date.now() - t) / 1000));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The gate with a `$STRATA_A11Y_ONLY` that names nothing real: it must stop, non-zero, and say why. */
function scopePlant(plant) {
  return new Promise((done) => {
    const t = Date.now();
    const child = spawn(process.execPath, [join(HERE, 'verify-a11y.mjs')], { env: { ...process.env, STRATA_A11Y_ONLY: plant.value, STRATA_A11Y_DIST: DIST } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => {
      const secs = Math.round((Date.now() - t) / 1000);
      const line = out.split('\n').find((l) => plant.expect.test(l));
      if (code === 0) done({ plant, ok: false, why: `the gate passed with $STRATA_A11Y_ONLY=${JSON.stringify(plant.value)} (${secs}s)` });
      else if (!line) done({ plant, ok: false, why: `exit ${code}, but no line names the scope (${secs}s): ${out.trim().split('\n')[0]}` });
      else done({ plant, ok: true, why: `exit ${code} in ${secs}s; ${line.trim().slice(0, 120)}` });
    });
  });
}

/** A copy of the kit package with one line broken; its kit suite must fail on a test the plant names. */
async function kitPlant(plant) {
  const top = mkdtempSync(join(tmpdir(), `strata-kit-${plant.id}-`));
  const dir = join(top, 'packages/strata');
  try {
    cpSync(join(ROOT, 'tsconfig.base.json'), join(top, 'tsconfig.base.json'));
    symlinkSync(join(ROOT, 'node_modules'), join(top, 'node_modules'));
    // The whole package but its build output and installs: some kit tests read the README, the CHANGELOG and scripts.
    for (const f of readdirSync(KIT).filter((n) => !['node_modules', 'dist', 'coverage'].includes(n) && !n.endsWith('.tgz'))) {
      // Dereferenced: a linked entry copied as a link would carry the plant into the real kit.
      cpSync(join(KIT, f), join(dir, f), { recursive: true, dereference: true });
    }
    symlinkSync(join(KIT, 'node_modules'), join(dir, 'node_modules'));
    const file = join(dir, plant.file);
    const src = readFileSync(file, 'utf8');
    const n = src.split(plant.find).length - 1;
    if (n !== 1) return { plant, ok: false, why: `the plant matched ${n} times in ${plant.file}, not once; update it` };
    writeFileSync(file, src.replace(plant.find, plant.to));
    const t = Date.now();
    const { code, out } = await exec(process.execPath, [VITEST, 'run', '--reporter=dot', plant.tests ?? 'src/kit'], dir, 180_000);
    const secs = Math.round((Date.now() - t) / 1000);
    const fails = [...new Set((out.match(/FAIL .*$/gm) ?? []).map((l) => l.trim()))];
    const named = fails.filter((l) => plant.expect.test(l));
    if (code === 0) return { plant, ok: false, why: `the kit suite passed with the plant in place (${secs}s)` };
    if (!named.length) return { plant, ok: false, why: `exit ${code}, but no failing test the plant names (${secs}s): ${fails.slice(0, 2).join(' / ') || out.split('\n').slice(-3).join(' ')}` };
    return { plant, ok: true, why: `${fails.length} failing in ${secs}s (${plant.tests ?? 'src/kit'}); ${named.slice(0, 2).join(' / ')}` };
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
}

const started = Date.now();
await new Promise((r) => web.listen(0, '127.0.0.1', r));
// Every `<id>.localhost` is the server above.
const server = await playwright().chromium.launchServer({ args: ['--host-resolver-rules=MAP *.localhost 127.0.0.1'] });
let results;
try {
  const ws = server.wsEndpoint();
  // The gate plants share one Chromium and one server; the kit plants run beside them, three at a time.
  // Plant ids on the command line run only those (while working on one); the gate run passes none.
  const pick = process.argv.slice(2);
  const only = (list) => (pick.length ? list.filter((p) => pick.includes(p.id)) : list);
  const [gate, kit, scope] = await Promise.all([
    pool([...only(PLANTS).map((p) => ['gate', p]), ...only(SCRIPT_PLANTS).map((p) => ['script', p])], 8, ([kind, plant]) => (kind === 'gate' ? gatePlant(plant, ws) : scriptPlant(plant, ws))),
    pool(only(KIT_PLANTS), 3, kitPlant),
    pool(only(SCOPE_PLANTS), 2, scopePlant),
  ]);
  results = [...gate, ...kit, ...scope];
} finally {
  await server.close();
  web.close();
}

let failed = false;
for (const r of results) {
  console.log(`${r.ok ? 'caught' : 'MISSED'} ${r.plant.id} (${r.plant.what}): ${r.why}`);
  if (!r.ok) failed = true;
}
console.log(`a11y selftest: ${results.filter((r) => r.ok).length}/${results.length} plants caught (${PLANTS.length} in the site bundle, ${SCRIPT_PLANTS.length} in the gate script, ${SCOPE_PLANTS.length} scopes, ${KIT_PLANTS.length} in the kit source); ${Math.round((Date.now() - started) / 1000)}s`);
process.exit(failed ? 1 : 0);
