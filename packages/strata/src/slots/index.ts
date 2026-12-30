/**
 * Named slots without React: the attribute names, the bootstrap reader,
 * `getSlot` for any hydrating framework and `slotAttrs` for any templating.
 * The Vite manifest plugin is `@iluisa/strata/slots/vite`; the React
 * component is `Slot` in the kit.
 */
export {
  BOOTSTRAP_ID, ID_ATTR, OPTION_ATTR, SECTION_ATTR, SLOT_ATTR, SLOT_ID, SLOT_KEY, SLOT_KINDS,
  coerceSlotValue, getSlot, isSafeHref, isSlotId, parseBootstrap, readBootstrap, resetBootstrap, slotAttrs, trackAttrs,
  type SlotBootstrap, type SlotImage, type SlotKind, type SlotLink, type SlotValues,
} from './core';
export { buildManifest, scanSource, type ManifestSlot, type SlotManifest, type ScanProblem } from './manifest';
