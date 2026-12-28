---
title: Harbor 離線安裝與 Trivy 弱點掃描
description: 在離線環境用離線安裝包架設 Harbor 的注意事項，以及 Trivy 需要開通哪些外部網址才能更新弱點資料庫。
date: 2026-12-28
series: harbor
order: 1
tags: [Harbor, Trivy, Docker, Registry]
---

離線環境無法直接從 Docker Hub 拉映像，所以需要一座私有映像倉庫。Harbor 提供離線安裝包，下載後帶進離線環境就能安裝。

## 安裝前準備

- 一台 Linux 主機，已安裝 Docker 與 Docker Compose。
- 從 Harbor 的 GitHub Releases 下載 **offline installer**，帶進離線環境解壓縮。
- 決定 Harbor 的 **hostname**：要用 IP 還是 FQDN。這個決定會影響憑證與拉取網址，見下方提醒。

## 安裝步驟與注意事項

1. **確認 docker-compose 路徑**：安裝腳本會去找 docker-compose，舊版環境要確認它在 `/usr/bin` 底下，或建立連結。
2. **編輯 `harbor.yml`**：
   - `hostname` 設成 Harbor 主機的 IP 或 FQDN，例如 `192.0.2.50`。
   - 測試環境如果還沒有憑證，可以先把 `https` 區塊註解掉，用 HTTP 跑起來。
3. **執行安裝**：

   ```bash
   sudo ./install.sh                # 不含 Trivy
   sudo ./install.sh --with-trivy   # 含 Trivy 弱點掃描
   ```

4. **登入測試**：沒有設定 HTTPS 時，要指定 IP 與 port：

   ```bash
   docker login 192.0.2.50:80
   ```

5. **讓 Docker 用 HTTP 連線**：用戶端的 `/etc/docker/daemon.json` 要把 Harbor 加入 `insecure-registries`，然後重啟 Docker：

   ```json
   {
     "insecure-registries": ["192.0.2.50:80"]
   }
   ```

   ```bash
   sudo systemctl restart docker
   ```

> **HTTP 只適合測試。**正式環境請啟用 HTTPS，憑證的 SAN 要同時包含 IP 與 FQDN。憑證只有 FQDN 時可能導致拉取失敗，詳見〈重建 Tanzu 環境的除錯日誌〉。

## Trivy：弱點資料庫更新需要連外

Trivy 掃描時要下載弱點資料庫，資料庫放在 GitHub 上，所以在離線環境會掃描失敗。需要向防火牆申請開通下列網址：

| 網址 | 用途 |
|---|---|
| `https://github.com/` | Release 與資料庫來源 |
| `https://api.github.com/` | 查詢最新版本 |
| `https://uploads.github.com/` | Release 檔案 |
| `https://avatars.githubusercontent.com/` | GitHub 相關資源 |
| `https://ghcr.io/` | 弱點資料庫（OCI 映像） |
| `https://pkg-containers.githubusercontent.com/` | ghcr.io 的實際下載位置 |

開通後，在 Harbor 主機上用下面的指令測試，能列出 Release 清單就代表網路通了：

```bash
curl https://api.github.com/repos/aquasecurity/trivy-db/releases
```

參考：Stack Overflow〈Trivy scan always fails: failed to download vulnerability DB〉。

> 如果防火牆無法開通，也可以考慮在能連外的主機下載資料庫，再定期帶進離線環境更新。
