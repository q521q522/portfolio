---
title: Kubernetes 元件與設定檔位置
description: Control Plane 與 Worker Node 各有哪些元件、誰跟誰溝通，以及排錯與做組態檢核時最常翻的設定檔都放在哪裡。
date: 2025-05-13
series: k8s
order: 1
tags: [Kubernetes, Architecture, kubelet, etcd]
---

排錯時最常問的問題是「這個設定在哪裡改？」。先把元件和檔案位置對起來，後面不管是除錯還是做 CIS 檢核都會快很多。

![Kubernetes 元件與設定檔](/portfolio/images/notes/k8s-components.svg)

## Control Plane

| 元件 | 負責的事 |
|---|---|
| **kube-apiserver** | 所有操作的唯一入口。kubectl、kubelet、controller 都只跟它溝通（預設 6443 port） |
| **etcd** | 叢集狀態的資料庫，只有 apiserver 會直接讀寫 |
| **kube-scheduler** | 決定新的 Pod 要放在哪個節點 |
| **kube-controller-manager** | 執行各種 controller，讓實際狀態持續趨近期望狀態，例如維持 Deployment 的副本數 |
| **cloud-controller-manager** | 對接底層平台，例如建立 LoadBalancer、管理節點；在 Tanzu 上對接 vSphere |

在 kubeadm 架構的叢集裡，這些元件大多以 **static pod** 執行，設定檔就是 `/etc/kubernetes/manifests/` 底下的 YAML。kubelet 會監看這個目錄，檔案一改就自動重啟對應的元件。

## Worker Node

| 元件 | 負責的事 |
|---|---|
| **kubelet** | 節點上的代理程式，以 systemd 服務執行。向 apiserver 回報狀態，並依指示建立 Pod |
| **kube-proxy** | 依照 Service 設定撰寫 iptables／IPVS 規則，讓流量能導到 Pod |
| **Container runtime（CRI）** | 實際執行容器，例如 containerd |

## 常用設定檔

| 路徑 | 內容 |
|---|---|
| `~/.kube/config` | kubectl 連線用的 kubeconfig |
| `/etc/kubernetes/manifests/` | apiserver、controller-manager、scheduler、etcd 的 static pod 定義 |
| `/etc/kubernetes/pki/` | 叢集憑證與私鑰 |
| `/etc/kubernetes/admin.conf` | 管理員 kubeconfig，權限最大 |
| `/etc/kubernetes/scheduler.conf`、`controller-manager.conf` | 各元件連 apiserver 用的 kubeconfig |
| `/etc/kubernetes/kubelet.conf` | kubelet 連 apiserver 用的 kubeconfig |
| `/var/lib/kubelet/config.yaml` | kubelet 的組態設定 |

> 這些檔案的**權限與擁有者**，正是 CIS Benchmark 檢核的重點，見〈用 CIS Benchmark 做 Kubernetes 定期組態檢核〉。

## 排錯時的入口

```bash
# Control Plane 元件（static pod）
kubectl get pods -n kube-system
crictl ps | grep kube-apiserver          # apiserver 掛掉、kubectl 不能用的時候

# kubelet（systemd）
systemctl status kubelet
journalctl -u kubelet -f
```
