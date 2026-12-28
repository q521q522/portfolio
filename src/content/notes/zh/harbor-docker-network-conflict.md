---
title: 重開機後連不到 Harbor：Docker 網段衝突排查
description: Docker 自動分配的 bridge 網段剛好和既有網段重疊，主機把回程封包送進了 bridge。用 tcpdump 與 route 找出問題，並固定 Docker 網段避免再犯。
date: 2026-12-28
series: harbor
order: 2
tags: [Harbor, Docker, Networking, Troubleshooting]
---

Harbor 主機重開機後，某個網段的用戶端突然連不到 Harbor，但其他網段都正常。這是很典型的 **Docker 網段與既有網段衝突**。

## 症狀

- Harbor 主機重開機後，來自某個網段的用戶端連不到 Harbor。
- 同一時間，其他網段的用戶端可以正常使用。

## 排查過程

**1. 看 Harbor 的存取紀錄，確認請求有沒有進來**

```bash
tail -f /var/log/harbor/portal.log
```

**2. 用 tcpdump 確認封包有沒有到主機**

```bash
sudo tcpdump -i any port 443
```

封包有進來，代表不是防火牆擋住，問題出在**主機回程**。

**3. 看路由表**

```bash
ip route        # 或 route -n
```

發現 Docker 重開機後，把 Harbor 的 compose 網路（`harbor_harbor`）配到了一段跟用戶端所在網段重疊的網段。主機要回應用戶端時，封包被導進 Docker 的 bridge，而不是從實體網卡送出去。

![Docker bridge 網路與 NAT](/portfolio/images/notes/k8s-docker-bridge.svg)

## 為什麼會這樣

Docker 預設的 bridge 是 `172.17.x.x`，之後每建立一個自訂網路，就從 `172.17`、`172.18`、`172.19`…依序往下分配。私有網路（RFC 1918）也常用 `172.16.x.x`～`172.31.x.x` 這一段，只要撞到，就會出現「某些網段連不到」的怪現象。

## 解法

**臨時解法**：先用 `docker network create` 多建立一個網路，把衝突的網段佔掉，重新啟動後 `harbor_harbor` 就被分配到其他網段，問題暫時解除。

**比較好的做法**：直接替 Docker 指定不會和既有網段衝突的網段。

方法一：在 `/etc/docker/daemon.json` 指定預設位址池，所有自動建立的網路都從這裡分配：

```json
{
  "bip": "<docker0-使用的網段，例如 x.x.x.1/24>",
  "default-address-pools": [
    { "base": "<不與既有網段衝突的網段>/16", "size": 24 }
  ]
}
```

方法二：只固定 Harbor 的網路。在 Harbor 的 `docker-compose.yml` 為網路指定 subnet，或事先建立好網路：

```bash
docker network create --driver=bridge \
  --subnet=<不衝突的網段>/16 --ip-range=<網段>/24 --gateway=<gateway-ip> harbor
```

改完記得 `docker compose down && docker compose up -d`，再確認 `ip route` 不再出現衝突的網段。

## 類似案例：TKC 拉不到 Harbor 映像

建好 TKC 後，Worker 拉 Harbor 映像一直逾時，問題也一樣：

1. 從 Worker 節點 `curl` Harbor 沒有回應。
2. 在 Harbor 主機上 `tcpdump`，封包有收到，代表是 Harbor 主機回不去。
3. `route -n` 發現 Docker 的 `172.17.x.x` 路由涵蓋了 TKC 的 Workload 網段。
4. 加一條更精確的路由，讓往 Workload 網段的封包從實體網卡出去：

   ```bash
   ip route add <workload-cidr> dev ens160 metric 100
   ```

這只是應急做法，重開機後會消失。根本解法還是用上面的方法替 Docker 換網段。
