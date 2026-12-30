import type { ConfiguratorConfig } from './types';

/** Every "Try it" config: `configs/<slug>.tsx` exporting `config`. */
const files = import.meta.glob<{ config: ConfiguratorConfig }>('./*.tsx', { eager: true });

export const CONFIGS: ConfiguratorConfig[] = Object.values(files).map((m) => m.config);
export const configFor = (slug: string) => CONFIGS.find((c) => c.slug === slug);
