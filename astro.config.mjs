// @ts-check
import { defineConfig } from 'astro/config';

// GitHub Pages 自訂網域：https://portfolio.yusian.dev/（網域在 repo 的 Settings → Pages 設定，站台放在根目錄）
// 舊網址 q521q522.github.io/portfolio/… 會由 GitHub 轉到同一頁
export default defineConfig({
  site: 'https://portfolio.yusian.dev',
  base: '/',
  trailingSlash: 'ignore',
  markdown: {
    shikiConfig: { theme: 'github-dark-dimmed', wrap: false },
  },
});
