---
title: Kubernetes 網路：從 docker0 到 Service
description: 一步步看懂容器網路：veth pair 與 Linux bridge、CNI 外掛如何安裝、建立 Pod 時網路怎麼接上，以及 ClusterIP、NodePort、LoadBalancer 的差別。
date: 2025-04-23
series: k8s
order: 2
tags: [Kubernetes, Networking, CNI, Flannel, Service]
---

Kubernetes 的網路看起來很複雜，但拆開來其實是一層一層疊上去的。先從單機的 Docker 開始看，再一路延伸到 Service。

## 第一層：單機上的容器網路

![Docker bridge 網路](/portfolio/images/notes/k8s-docker-bridge.svg)

- 每個容器都有自己的網路命名空間，裡面看到的網卡是 `eth0`。
- `eth0` 是一組 **veth pair** 的其中一端，另一端（`vethXXXX`）接在主機的 **Linux bridge** 上。可以把 veth pair 想成一條虛擬網路線。
- Docker 預設的 bridge 是 `docker0`，網段 `172.17.x.x`，gateway 是 `172.17.x.1`。自訂網路則會各自產生一個 `br-xxxx` bridge。
- 容器要連外時，由 iptables 做 **NAT（MASQUERADE）**，從主機的實體網卡送出去。

```bash
ip addr show docker0
bridge link                 # 看哪些 veth 接在哪個 bridge 上
iptables -t nat -S | grep MASQUERADE
```

## 第二層：CNI 外掛

到了 Kubernetes，Pod 網路改由 **CNI 外掛**負責。以 Flannel 為例，安裝時會發生這些事：

1. `kubectl apply -f kube-flannel.yml`，建立一個 **DaemonSet**，每個節點各跑一個 Flannel Pod。
2. Flannel Pod 的 init container 把主機的 `/opt/cni/bin/` 掛載進來。
3. 把 `flannel` 執行檔複製到每個節點的 `/opt/cni/bin/flannel`。
4. 之後 kubelet 建立 Pod 時，就會呼叫這支 CNI 外掛來設定網路。

## 第三層：建立 Pod 時網路怎麼接上

1. apiserver 決定把 Pod 放到某個節點後，通知該節點的 kubelet。
2. **Step 1**：kubelet 呼叫 container runtime 建立容器，此時容器**還沒有網路**。
3. **Step 2**：kubelet 呼叫 CNI 外掛，替容器建立 veth pair、接到節點上的 `cni0` bridge，並配發 IP。
4. 每個節點分到一段 Pod 網段，例如 Node A 是 `10.244.1.x`、Node B 是 `10.244.2.x`。跨節點的封包由 CNI（Flannel 用 VXLAN）負責送到另一個節點。

> 結構和 Docker 幾乎一樣，只是 bridge 從 `docker0` 換成 `cni0`，IP 改由 CNI 統一規劃，跨節點也能互通。

## 第四層：Service

Pod 會重建，IP 也會跟著變，所以需要一個穩定的入口，這就是 Service。

![Service 的三種類型](/portfolio/images/notes/k8s-service-types.svg)

| 類型 | 怎麼運作 | 從哪裡連得到 |
|---|---|---|
| **ClusterIP** | 配發一個虛擬 IP（例如 `10.96.x.x` 範圍內）。**沒有任何網卡擁有這個 IP**，kube-proxy 在每個節點寫好 iptables／IPVS 規則，把送往這個 IP 的流量轉給後端 Pod | 叢集內部 |
| **NodePort** | 在 ClusterIP 的基礎上，**每個節點**都開同一個 port（預設 30000–32767），從任一節點 IP 加上這個 port 進來，都會轉到 ClusterIP | 能連到節點的地方 |
| **LoadBalancer** | 在 NodePort 前面再加一個外部負載平衡器，對外提供單一 VIP | 外部網路 |

在 vSphere with Tanzu 上，`LoadBalancer` 的 VIP 是由 NSX ALB（AVI）配發的。這也是為什麼 AVI 憑證過期時，LoadBalancer 會一直 Pending。

## 排錯時的對照

| 症狀 | 先看哪一層 |
|---|---|
| 容器連不到外面 | 第一層：NAT、路由、proxy |
| Pod 一直 `ContainerCreating`，事件提到 network | 第二、三層：CNI 是否正常、`/opt/cni/bin` 有沒有執行檔 |
| Pod 之間互通，但用 Service 名稱連不到 | 第四層：Service selector、Endpoints、kube-proxy |
| 外部連不到 LoadBalancer | 第四層：外部 LB 與 VIP 狀態 |
