/* eslint-disable */
// Generated from tokens/*.tokens.json by scripts/build-tokens.mjs — do not edit.
// The Strata Tailwind 3 preset: `presets: [require('@iluisa/strata/tailwind')]`.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

/** A themed token with opacity-modifier support. */
const a = (v) => `color-mix(in srgb, var(${v}) calc(<alpha-value> * 100%), transparent)`;

/**
 * Deprecated since 0.3.0: import `@iluisa/strata/styles.css` (the kit's
 * compiled sheet) and drop this from `content`; it stays for 0.2.x apps
 * until 1.0.
 *
 * The kit's compiled modules. Tailwind does not merge a preset's `content`
 * into the consumer's, so a consumer spreads this into its own:
 * `content: [...require('@iluisa/strata/tailwind').content, ...yourOwnGlobs]`.
 * Without it every class only the kit spells is purged. In the package that is
 * `dist/kit`, built with non-ASCII class text kept as written
 * (`before:content-['·']`); in a checkout of the kit, its sources.
 */
const kit = path.join(__dirname, '..', 'kit');
const content = fs.existsSync(kit)
  ? [path.join(kit, '**', '*.js')]
  : [path.join(__dirname, '..', 'src', 'kit', '**', '*.{ts,tsx}')];

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content,
  theme: {
    extend: {
      "keyframes": {
        "fadeIn": {
          "0%": {
            "opacity": "0"
          },
          "100%": {
            "opacity": "1"
          }
        },
        "scaleIn": {
          "0%": {
            "opacity": "0",
            "transform": "scale(0.96)"
          },
          "100%": {
            "opacity": "1",
            "transform": "scale(1)"
          }
        },
        "flyIn": {
          "0%": {
            "opacity": "0",
            "transform": "translateX(-4px)"
          },
          "100%": {
            "opacity": "1",
            "transform": "translateX(0)"
          }
        },
        "slideInRight": {
          "0%": {
            "opacity": "0",
            "transform": "translateX(1.5rem)"
          },
          "100%": {
            "opacity": "1",
            "transform": "translateX(0)"
          }
        }
      },
      "animation": {
        "fadeIn": "fadeIn var(--duration-quick) var(--ease-enter)",
        "scaleIn": "scaleIn var(--duration-standard) var(--ease-enter)",
        "slideInRight": "slideInRight var(--duration-standard) var(--ease-enter)",
        "flyIn": "flyIn var(--duration-quick) var(--ease-enter)"
      },
      "transitionTimingFunction": {
        "spring": "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
        "DEFAULT": "cubic-bezier(.2, .8, .2, 1)",
        "enter": "var(--ease-enter)",
        "exit": "var(--ease-exit)",
        "move": "var(--ease-move)",
        "emphasis": "var(--ease-emphasis)"
      },
      "transitionDuration": {
        "DEFAULT": "var(--duration-quick)",
        "instant": "var(--duration-instant)",
        "quick": "var(--duration-quick)",
        "standard": "var(--duration-standard)",
        "deliberate": "var(--duration-deliberate)"
      },
      "fontFamily": {
        "sans": [
          "var(--font-sans)"
        ],
        "mono": [
          "var(--font-mono)"
        ]
      },
      "fontSize": {
        "xs": [
          "0.75rem",
          {
            "lineHeight": "1rem"
          }
        ],
        "small": [
          "0.8125rem",
          {
            "lineHeight": "1.125rem"
          }
        ],
        "sm": [
          "0.875rem",
          {
            "lineHeight": "1.25rem"
          }
        ],
        "base": [
          "0.9375rem",
          {
            "lineHeight": "1.375rem"
          }
        ],
        "lg": [
          "1.125rem",
          {
            "lineHeight": "1.625rem"
          }
        ],
        "xl": [
          "1.375rem",
          {
            "lineHeight": "1.75rem",
            "letterSpacing": "-0.015em"
          }
        ],
        "2xl": [
          "1.5rem",
          {
            "lineHeight": "2rem",
            "letterSpacing": "-0.015em"
          }
        ],
        "3xl": [
          "1.75rem",
          {
            "lineHeight": "2.125rem",
            "letterSpacing": "-0.02em"
          }
        ],
        "display": [
          "1.75rem",
          {
            "lineHeight": "2.125rem",
            "letterSpacing": "-0.02em"
          }
        ]
      },
      "borderRadius": {
        "DEFAULT": "var(--radius-md)",
        "sm": "var(--radius-sm)",
        "md": "var(--radius-md)",
        "lg": "var(--radius-lg)"
      },
      "boxShadow": {
        "float": "var(--shadow-float)",
        "notice": "var(--shadow-notice)",
        "raised": "var(--shadow-raised)"
      },
      "spacing": {
        "section": "var(--space-section)",
        "block": "var(--space-block)",
        "inline": "var(--space-inline)"
      },
      "colors": {
        "canvas": a('--bg-canvas'),
        "scrim": a('--scrim'),
        "frame": a('--bg-frame'),
        "sunken": a('--bg-sunken'),
        "fill": {
          "DEFAULT": a('--fill-strong'),
          "strong": a('--fill-strong')
        },
        "panel": a('--bg-surface'),
        "raised": a('--bg-raised'),
        "edge": {
          "DEFAULT": a('--border-subtle'),
          "strong": a('--border-strong'),
          "control": a('--border-control'),
          "hover": a('--border-hover')
        },
        "ink": {
          "DEFAULT": a('--fg'),
          "muted": a('--fg-muted'),
          "faint": a('--fg-faint')
        },
        "accent": {
          "DEFAULT": a('--accent'),
          "fg": a('--accent-fg'),
          "weak": a('--accent-weak')
        },
        "link": a('--link'),
        "action": {
          "DEFAULT": a('--action'),
          "fg": a('--action-fg')
        },
        "console": {
          "DEFAULT": a('--bg-console'),
          "fg": a('--fg-console'),
          "dim": a('--fg-console-dim'),
          "faint": a('--fg-console-faint')
        },
        "success": {
          "DEFAULT": a('--tone-success-fg'),
          "bg": a('--tone-success-bg'),
          "border": a('--tone-success-border')
        },
        "warning": {
          "DEFAULT": a('--tone-warning-fg'),
          "bg": a('--tone-warning-bg'),
          "border": a('--tone-warning-border')
        },
        "danger": {
          "DEFAULT": a('--tone-danger-fg'),
          "bg": a('--tone-danger-bg'),
          "border": a('--tone-danger-border')
        },
        "info": {
          "DEFAULT": a('--tone-info-fg'),
          "bg": a('--tone-info-bg'),
          "border": a('--tone-info-border')
        },
        "neutral": {
          "DEFAULT": a('--tone-neutral-fg'),
          "bg": a('--tone-neutral-bg'),
          "border": a('--tone-neutral-border')
        },
        "violet": {
          "DEFAULT": a('--tone-violet-fg'),
          "bg": a('--tone-violet-bg'),
          "border": a('--tone-violet-border')
        }
      }
    },
  },
};
module.exports.content = content;
