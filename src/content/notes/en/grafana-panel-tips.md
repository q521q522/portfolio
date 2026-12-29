---
title: "Grafana Panel Tips: SQL Time Macros, Infinity Paging and iframes"
description: Make SQL queries follow the dashboard time range, deal with the Infinity data source's page limit, and see which settings embedding needs in each direction.
date: 2026-12-29
series: monitoring
order: 3
tags: [Grafana, SQL, Infinity, iframe, Dashboard]
---

Three small problems that come up while building dashboards.

## 1. Make SQL queries follow the time range

With SQL data sources such as MySQL, MSSQL and PostgreSQL, **do not hard-code time in the WHERE clause**. Use Grafana's macros and the query follows the time picker:

| Macro | Expands to |
|---|---|
| `$__timeFilter(col)` | `col BETWEEN '<start>' AND '<end>'` |
| `$__timeFrom()` | Start of the range |
| `$__timeTo()` | End of the range |
| `$__timeGroupAlias(col, 5m)` | 5-minute buckets, aliased as `time` |

```sql
SELECT
  $__timeGroupAlias(created_at, 5m),
  COUNT(*) AS requests
FROM access_log
WHERE $__timeFilter(created_at)
GROUP BY 1
ORDER BY 1;
```

Outside SQL (an API URL, say), use the global variables: `${__from}` and `${__to}` are millisecond timestamps, and `${__from:date:iso}` gives ISO format.

## 2. Paging with the Infinity data source

When Infinity calls a paginated REST API, set the paging mode (offset, page number or cursor) in the query. Keep in mind:

- Infinity **caps the number of pages it fetches**. Past the cap, later pages simply do not appear and nothing errors, so it is easy to believe that is all the data.
- First try a **larger page size** (the API's `limit` or `page_size`) to need fewer pages.
- For really large data, ask the API to return aggregated results rather than having Grafana pull thousands of rows on every refresh.

## 3. iframes: two directions, two settings

"Embedding" often mixes up two different things.

### Direction 1: an external page inside a Grafana panel

Use a **Text** panel in **HTML** mode and paste:

```html
<iframe src="https://ops.example.com/status" width="100%" height="100%"
        style="border:none"></iframe>
```

This needs:

```ini
[panels]
disable_sanitize_html = true
```

**There is a security cost**: with sanitising off, anyone who can edit a panel can add a `<script>`, which is XSS. Turn it on only where every editor is trusted. The embedded site must also allow framing (no `X-Frame-Options: DENY` or CSP `frame-ancestors` blocking it).

### Direction 2: Grafana inside another page

```ini
[security]
allow_embedding = true
```

If the page embedding Grafana is on **a different domain** and users must sign in, the browser will not send the login cookie by default. Add:

```ini
[security]
cookie_samesite = none
cookie_secure = true
```

`SameSite=None` only works over HTTPS.

| Goal | Setting |
|---|---|
| Another site inside a panel | `[panels] disable_sanitize_html = true` |
| Grafana inside another site | `[security] allow_embedding = true` |
| Cross-domain embedding with login | Also `cookie_samesite = none` and `cookie_secure = true` |

Restart Grafana after any of these changes.
