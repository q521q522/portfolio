---
title: Linux 的 Proxy 設定：放哪個檔案、no_proxy 怎麼寫、哪些工具要另外設
description: export、~/.bashrc、/etc/profile.d 與 /etc/environment 的差別，no_proxy 不支援網段時的寫法，以及 dnf、apt、git、pip、systemd 服務與 sudo 各自的 proxy 設定。
date: 2026-12-29
series: linux
order: 8
tags: [Linux, Proxy, Shell, dnf, Offline]
---

離線環境要連外，通常只能走 proxy。設定本身只有兩行，但常常「明明設了卻沒生效」，原因多半是放錯地方，或那個工具根本不讀環境變數。

## 1. 基本設定

```bash
export http_proxy="http://proxy.example.com:3128"
export https_proxy="http://proxy.example.com:3128"
export no_proxy="localhost,127.0.0.1,.example.com"
```

- 有些程式只認大寫（`HTTP_PROXY`），保險起見大小寫都設。
- `https_proxy` 的值通常也是 `http://`，意思是「用 HTTP 連到 proxy」，不是打錯。

## 2. 放在哪裡

| 位置 | 影響範圍 | 何時生效 |
|---|---|---|
| 直接 `export` | 目前這個 shell | 立即，關掉就沒了 |
| `~/.bashrc` | 這個使用者的互動式 shell | 開新的 shell |
| `/etc/profile.d/proxy.sh` | 所有使用者的登入 shell | 重新登入 |
| `/etc/environment` | 所有登入階段（不只 shell） | 重新登入 |

- 要給所有人用，建議新增 `/etc/profile.d/proxy.sh`，不要直接改 `/etc/profile`。
- `/etc/environment` 只能寫 `KEY=value`，**不支援變數展開**，也不能寫 `export`。
- 這些檔案都**不需要重開機**，重新登入就會生效。

取消設定：

```bash
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY
```

## 3. no_proxy 不支援網段怎麼辦

`no_proxy` 只能列主機名稱、網域與 IP。部分工具支援 `192.0.2.0/24` 這種寫法，但**很多不支援**。

- **優先用網域尾碼**：`.example.com` 會涵蓋所有子網域，最好維護。
- 真的要排除一整段 IP，可以用 bash 展開產生清單：

```bash
# 198.51.100.1 到 198.51.100.254
export no_proxy="${no_proxy},$(echo 198.51.100.{1..254} | tr ' ' ',')"
# 一段 /21（8 個 /24）
export no_proxy="${no_proxy},$(echo 198.51.{96..103}.{1..254} | tr ' ' ',')"
```

清單很長，只建議暫時用。

## 4. 不吃環境變數的工具，要另外設

| 工具 | 設定 |
|---|---|
| dnf / yum | `/etc/dnf/dnf.conf` 的 `[main]` 加 `proxy=http://proxy.example.com:3128` |
| apt | `/etc/apt/apt.conf.d/95proxy`：`Acquire::http::Proxy "http://proxy.example.com:3128";` |
| git | `git config --global http.proxy http://proxy.example.com:3128` |
| pip | `pip config set global.proxy http://proxy.example.com:3128` |
| systemd 服務 | 服務不會讀你的 shell 設定，用 `systemctl edit <服務>` 加 `Environment=` |

Docker daemon 就是 systemd 服務的典型例子，見〈[離線環境的 Docker](/portfolio/notes/docker-behind-proxy-private-ca/)〉。

### sudo 會清掉環境變數

```bash
sudo -E dnf install <package>      # 保留目前的環境變數
```

或在 `visudo` 加上 `Defaults env_keep += "http_proxy https_proxy no_proxy"`。

## 5. 驗證

```bash
env | grep -i proxy
curl -sI https://www.example.com/             # 走 proxy
curl -sI --noproxy '*' https://192.0.2.10/    # 這次不走 proxy
curl -x http://proxy.example.com:3128 -sI https://www.example.com/   # 指定 proxy
```
