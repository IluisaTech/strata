/**
 * Bundler-provided globals the kit reads defensively. `Button` warns in
 * development (`import.meta.env?.DEV`); a Vite consumer replaces it, any
 * other runtime leaves it undefined and the warning stays silent.
 */
interface ImportMeta {
  readonly env?: { readonly DEV?: boolean };
}
