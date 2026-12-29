---
title: Grafana 面板技巧：SQL 時間巨集、Infinity 分頁與 iframe 嵌入
description: 讓 SQL 查詢跟著儀表板時間範圍走、處理 Infinity 資料來源的分頁上限，以及在面板嵌入外部頁面（和把 Grafana 嵌進別的網頁）各需要哪些設定。
date: 2026-12-29
series: monitoring
order: 3
tags: [Grafana, SQL, Infinity, iframe, Dashboard]
---

三個做儀表板時常遇到的小問題。

## 1. 讓 SQL 查詢跟著時間範圍走

用 MySQL、MSSQL、PostgreSQL 等 SQL 資料來源時，**不要把時間寫死在 WHERE 條件裡**，改用 Grafana 的巨集，查詢就會跟著右上角的時間範圍變動：

| 巨集 | 展開結果 |
|---|---|
| `$__timeFilter(col)` | `col BETWEEN '<開始>' AND '<結束>'` |
| `$__timeFrom()` | 時間範圍的開始 |
| `$__timeTo()` | 時間範圍的結束 |
| `$__timeGroupAlias(col, 5m)` | 依 5 分鐘分組，並命名為 `time` |

```sql
SELECT
  $__timeGroupAlias(created_at, 5m),
  COUNT(*) AS requests
FROM access_log
WHERE $__timeFilter(created_at)
GROUP BY 1
ORDER BY 1;
```

非 SQL 的地方（例如 API 網址）可以用全域變數：`${__from}`、`${__to}` 是毫秒時間戳，`${__from:date:iso}` 是 ISO 格式。

## 2. Infinity 資料來源的分頁

用 Infinity 呼叫 REST API 時，如果 API 有分頁，可以在查詢中設定分頁方式（offset、頁碼或 cursor）。要注意：

- Infinity 會**限制最多抓取的頁數**，資料量超過時，後面的頁數不會出現，而且不會報錯，很容易以為資料就這麼多。
- 先試著把**每頁筆數調大**（例如 API 的 `limit`、`page_size` 參數），減少頁數。
- 資料量真的很大時，比較好的做法是請 API 端提供彙總後的結果，而不是讓 Grafana 每次刷新都抓幾千筆。

## 3. iframe：兩個方向，兩組設定

「嵌入」常常被混在一起講，其實是兩件不同的事：

### 方向一：在 Grafana 面板裡嵌入外部頁面

用 **Text** 面板，模式選 **HTML**，貼上：

```html
<iframe src="https://ops.example.com/status" width="100%" height="100%"
        style="border:none"></iframe>
```

需要在設定檔開啟：

```ini
[panels]
disable_sanitize_html = true
```

**這有資安風險**：關掉後，任何有編輯權限的人都能在面板裡放 `<script>`，形成 XSS。只在編輯者都可信任的環境開啟。另外，被嵌入的網站本身也要允許被嵌入（沒有用 `X-Frame-Options: DENY` 或 CSP `frame-ancestors` 擋住）。

### 方向二：把 Grafana 嵌進別的網頁

```ini
[security]
allow_embedding = true
```

如果嵌入 Grafana 的頁面和 Grafana **不在同一個網域**，而且需要登入，瀏覽器預設不會送出登入 cookie，還要設定：

```ini
[security]
cookie_samesite = none
cookie_secure = true
```

`SameSite=None` 一定要搭配 HTTPS。

| 想做的事 | 設定 |
|---|---|
| 面板裡嵌別的網站 | `[panels] disable_sanitize_html = true` |
| 別的網站嵌 Grafana | `[security] allow_embedding = true` |
| 跨網域嵌入且需要登入 | 再加 `cookie_samesite = none`、`cookie_secure = true` |

改完設定都要重啟 Grafana。
