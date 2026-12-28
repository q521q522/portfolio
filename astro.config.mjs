// @ts-check
import { defineConfig } from 'astro/config';

// GitHub Pages：https://q521q522.github.io/portfolio/
export default defineConfig({
  site: 'https://q521q522.github.io',
  base: '/portfolio',
  trailingSlash: 'ignore',
  markdown: {
    shikiConfig: { theme: 'github-dark-dimmed', wrap: false },
  },
});
