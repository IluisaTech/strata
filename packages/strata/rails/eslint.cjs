/**
 * Strata rails: the token-layer ESLint selectors, shared by every
 * consumer of `@iluisa/strata`. CommonJS so an `.eslintrc.cjs` can require it:
 *
 *   const { TOKEN_SELECTORS } = require('@iluisa/strata/rails/eslint');
 *   rules: { 'no-restricted-syntax': ['error', ...TOKEN_SELECTORS] }
 *
 * The selectors fail a raw palette class, an arbitrary pixel type size and
 * the uppercase micro-label. Apply them to sources, not tests: a test that
 * proves the codemod maps `text-gray-500` has to be allowed to write it.
 * Porting old code? `@iluisa/strata/rails/codemod` rewrites palette classes
 * to roles first, so the rule starts from zero and stays a gate on the next
 * one rather than a wall of errors somebody switches off.
 */
'use strict';

const TOKEN_SELECTORS = [
    {
      selector:
        "Literal[value=/(^|\\s)(?:[a-z-]+:)*(?:text|bg|border|ring|divide|from|to|via|outline|decoration|placeholder|caret|accent|fill|stroke)-(?:gray|brand|primary|surface|tertiary|emerald|green|teal|lime|amber|yellow|orange|red|rose|blue|sky|indigo|cyan|purple|violet|fuchsia|pink|slate|zinc|stone)-(?:[0-9]{2,3}|light|dark)(?:\\/[0-9]{1,3})?(\\s|$)/]",
      message:
        'Raw palette class. Name the role, not the step: canvas / panel / raised, '
        + 'ink / ink-muted / ink-faint, edge / edge-strong, accent / accent-fg / accent-weak, '
        + 'action / action-fg, and the five tones (success | warning | danger | info | neutral, '
        + 'each with -bg and -border). Porting old code? Run the codemod: '
        + '`node node_modules/@iluisa/strata/dist/scripts/codemod-tokens.mjs <file>`.',
    },
    {
      selector: "Literal[value=/text-\\[[0-9.]+px\\]/]",
      message:
        'Arbitrary type size. One scale, five steps, by role: text-xl (page title), '
        + 'text-base (section), text-sm (body), text-xs (label and meta).',
    },
    {
      selector:
        "JSXAttribute[name.name='className'] Literal[value=/(^|\\s)uppercase(\\s|$)/]",
      message:
        'The uppercase micro-label is retired. If it was carrying a '
        + 'heading, use SectionTitle; if it was carrying nothing, nothing replaces it.',
    },
];

/**
 * The state and fold selectors. **Off by default**: they are not part of
 * TOKEN_SELECTORS; add them once your tree is migrated (run
 * `dist/scripts/codemod-states.mjs` over it first). The counted form of the same rules,
 * for a baseline, is `scanStates`/`countStates` in `@iluisa/strata/rails`.
 *
 *   const { STATE_SELECTORS, FOLDED_SELECTORS } = require('@iluisa/strata/rails/eslint');
 */
const LOADING_COND = '/\\b(?:\\w*[lL]oading\\w*|\\w*[pP]ending|\\w*[fF]etching\\w*)\\b/';
const LOADING_TAG = '/^(?:Skeleton\\w*|Spinner|Loader\\w*|Loading\\w*|\\w*Placeholder)$/';
const STATE_MESSAGE =
  'A loading branch beside the component. Pass the component `state` '
  + "(state={loading ? 'loading' : 'ready'}) or wrap the read in AsyncRegion placeholder; "
  + 'it draws its own shape on the kit clock. scripts/codemod-states.mjs rewrites the plain cases.';
const STATE_SELECTORS = [
  {
    selector: `ConditionalExpression[test.name=${LOADING_COND}] > JSXElement.consequent[openingElement.name.name=${LOADING_TAG}]`,
    message: STATE_MESSAGE,
  },
  {
    selector: `ConditionalExpression[test.property.name=${LOADING_COND}] > JSXElement.consequent[openingElement.name.name=${LOADING_TAG}]`,
    message: STATE_MESSAGE,
  },
  {
    selector: `LogicalExpression[operator='&&'][left.name=${LOADING_COND}] > JSXElement.right[openingElement.name.name=${LOADING_TAG}]`,
    message: STATE_MESSAGE,
  },
  {
    selector: `LogicalExpression[operator='&&'][left.property.name=${LOADING_COND}] > JSXElement.right[openingElement.name.name=${LOADING_TAG}]`,
    message: STATE_MESSAGE,
  },
];

/** The 30 names folded in 0.2.0; kept equal to the kit's FOLDED_NAMES by a package test. */
const FOLDED_NAMES = [
  'EmptyState', 'NotAvailable', 'UnconfiguredState', 'Skeleton', 'Card', 'Panel', 'Well', 'SectionCard', 'ChartCard',
  'ClickableCard', 'ResourceCard', 'SectionTitle', 'DetailSection', 'AttentionList', 'CheckList', 'OfferList', 'DiffRows',
  'ReorderList', 'TableFrame', 'DetailGrid', 'DetailGridFull', 'SentenceRows', 'Term', 'TransferProgress', 'Modal',
  'TypedConfirm', 'SidePanel', 'MenuButton', 'PageActions', 'CopyCommandButton',
];
const FOLDED_SELECTORS = [
  {
    selector: `JSXOpeningElement[name.name=/^(?:${FOLDED_NAMES.join('|')})$/]`,
    message:
      'Folded in Strata 0.2.0. Use its replacement (DEPRECATIONS in @iluisa/strata/kit): '
      + 'Surface, Section, List, StateMessage, Dialog, Drawer, Menu, Toolbar, CopyButton, Progress.',
  },
];

/**
 * The taste rails: one ESLint plugin whose every message
 * names its TASTE.md rule (`T-xx: <rule>. Use <right pattern>.`). See
 * `rails/taste.cjs`; flat config: `module.exports = [tasteConfig({ files })]`.
 */
const { tastePlugin, tasteRules, tasteConfig, RULE_META, FOLDED_USE } = require('./taste.cjs');
/** The Strata class set for `strata/known-classes` and `countRawUtilities`: `strataSet({ css, prefixes, classes })`. */
const { strataSet } = require('./classes.cjs');

module.exports = {
  TOKEN_SELECTORS, STATE_SELECTORS, FOLDED_SELECTORS, FOLDED_NAMES,
  tastePlugin, tasteRules, tasteConfig, TASTE_RULE_META: RULE_META, FOLDED_USE, strataSet,
};
