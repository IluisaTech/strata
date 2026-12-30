/**
 * Test-only Tailwind config (not published): the preset alone, so the kit's
 * cascade tests (`tailwindFor`) resolve utilities exactly as a consumer
 * using `@iluisa/strata/tailwind` would.
 */
import preset from './tailwind/preset.cjs';

export default { presets: [preset], content: [] };
