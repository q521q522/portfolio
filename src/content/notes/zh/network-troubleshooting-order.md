---
title: 連線不通時的排查順序：DNS、路由、監聽、連線測試到封包
description: 服務連不到時，與其每個工具都試一次，不如照順序一層層排除：名稱解析、ip route get、ss 看監聽、curl／nc 測連線、防火牆，最後用 tcpdump 看封包。
date: 2026-12-29
series: linux
order: 9
tags: [Linux, Networking, tcpdump, ss, Troubleshooting]
---

「連不到」可能出在任何一層。照下面的順序一步步確認，通常前三步就能找到原因，而且每一步的結果都能清楚交代給網路或資安同事。

以「從這台主機連 `app.example.com:443` 失敗」為例。

## 1. 名稱解析對嗎？

```bash
getent hosts app.example.com      # 依系統設定解析（含 /etc/hosts）
dig +short app.example.com        # 只問 DNS
```

兩個結果不同，通常是 `/etc/hosts` 有舊的設定。

## 2. 封包會從哪張網卡、哪條路由出去？

```bash
ip route get 192.0.2.50
# 192.0.2.50 via 192.0.2.1 dev ens192 src 192.0.2.20
```

Linux 選路由的規則：

1. **最長前綴優先**：範圍越小、越精準的路由優先。例如同時有 `192.0.2.0/24` 和 `192.0.2.0/25`，連 `192.0.2.10` 會走 `/25`。
2. 前綴長度相同時，比 **metric**，數字小的優先（`ip route show` 可以看到）。

所以不要只看路由表猜，直接用 `ip route get` 問核心「實際會怎麼走」。

需要加靜態路由（以 NetworkManager 為例）：

```bash
sudo nmcli connection modify ens192 +ipv4.routes "198.51.100.0/24 192.0.2.1"
sudo nmcli connection up ens192
```

Ubuntu 桌面版也可以用 `nmtui` → Edit a connection → Routing 設定。

## 3. 對方的服務真的有在聽嗎？

在服務所在的主機上：

```bash
ss -lntp          # 監聽中的 TCP 埠與程式
ss -antp          # 所有 TCP 連線
```

| 參數 | 意思 |
|---|---|
| `-l` | 只看監聽中的 |
| `-n` | 顯示數字，不解析名稱（比較快） |
| `-t` / `-u` | TCP / UDP |
| `-p` | 顯示是哪個程式 |
| `-a` | 監聽與已建立的連線都列出 |

`netstat -lntp` 也能用，參數意思一樣，只是較新的系統預設不一定有安裝。

特別注意監聽位址：`127.0.0.1:3000` 代表**只接受本機連線**，外面當然連不到；`0.0.0.0:3000` 或 `*:3000` 才是所有網卡都接受。

## 4. 從用戶端測連線

```bash
nc -zv app.example.com 443                  # TCP 通不通
curl -v https://app.example.com/            # 看 TLS 握手與 HTTP 回應
curl -vk https://app.example.com/           # 暫時略過憑證檢查，區分是不是憑證問題
curl -v --noproxy '*' https://192.0.2.50/   # 確定不是走到 proxy
curl http://localhost:9100/metrics          # 測本機的 exporter
```

結果怎麼看：

| 現象 | 可能原因 |
|---|---|
| `Connection refused` | 封包到了，但對方那個埠沒有程式在聽 |
| 一直卡住直到 timeout | 中間被防火牆丟掉，或路由不對 |
| TLS 錯誤 | 網路是通的，問題在憑證 |

## 5. 防火牆

```bash
sudo firewall-cmd --list-all
```

設定方式見〈[限制 SSH 來源與金鑰登入](/portfolio/notes/firewalld-ssh-access/)〉。主機防火牆都開了還是不通，就要請網路同事看中間的設備。

## 6. 最後一招：看封包

```bash
sudo tcpdump -i any -nn port 443 and host 192.0.2.50
```

- `-i any`：所有網卡；也可以指定 `-i ens192`。
- `-nn`：IP 和埠都不轉成名稱，輸出比較快也比較好讀。

怎麼判讀：

- 只看到自己送出的 **SYN**，沒有回應 → 封包在路上被丟了，或對方沒收到。
- 看到對方回 **RST** → 對方收到了，但拒絕（埠沒開，或被對方的防火牆拒絕）。
- 三向交握完成但之後斷線 → 往應用程式或 TLS 方向查。

在兩端同時抓，就能確定封包是在哪一段不見的。
