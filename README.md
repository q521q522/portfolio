# Portfolio

個人作品集網站（中英雙語），以 [Astro](https://astro.build) 建置，推送到 `main` 後由 GitHub Actions 自動部署到 GitHub Pages：
<https://q521q522.github.io/portfolio/>

## 結構

| 路徑 | 說明 |
|---|---|
| `src/data/profile.ts` | 個人簡介、經歷、技能、證照（中英文） |
| `src/data/projects.ts` | 專案列表（卡片） |
| `src/components/projects/` | 各專案的案例頁內容 |
| `src/components/diagrams/` | 以 SVG 重新繪製的架構圖 |
| `src/pages/` | 路由（中文在根目錄，英文在 `en/`） |

## 本機預覽（Podman，不在主機安裝 Node.js）

```bash
podman run --rm -it -v "$PWD:/app:Z" -w /app -p 4321:4321 docker.io/library/node:22-alpine \
  sh -c "npm ci && npx astro dev --host 0.0.0.0"
```

開啟 <http://localhost:4321/portfolio/>

## 推送前的敏感資訊檢查

`.githooks/pre-push` 會在每次 push 前檢查機密、個資、封鎖詞、圖片 EXIF 與 Office/PDF 檔，不通過就擋下。
啟用方式：`git config core.hooksPath .githooks`
