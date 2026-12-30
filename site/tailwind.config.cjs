const strata = require('@iluisa/strata/tailwind');

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [strata],
  content: [...strata.content, './index.html', './src/**/*.{ts,tsx}'],
};
