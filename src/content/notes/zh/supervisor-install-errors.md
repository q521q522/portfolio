---
title: Supervisor 安裝失敗的 6 種錯誤與解法
description: 啟用 vSphere with Tanzu 時遇過的錯誤訊息、原因與處理方式：proxy、防火牆 port、系統 Pod 異常、離線映像，以及 Harbor 憑證。
date: 2026-05-05
series: tanzu
order: 5
tags: [Tanzu, Supervisor, Troubleshooting, Proxy, Firewall]
---

這篇整理我在不同時間安裝、重裝 Supervisor 時遇過的錯誤。每一則都寫成「錯誤訊息 → 原因 → 解法」，方便直接拿錯誤訊息搜尋。

## 1. Supervisor Service 安裝逾時：`Client.Timeout exceeded`

**錯誤訊息**

```text
Service: tkg.vsphere.vmware.com. A general system error occurred.
Error message: Get "http://localhost:1080/external-cert/http1/<supervisor-ip>/5000/v2/tkg-svs/package/...":
net/http: request canceled (Client.Timeout exceeded while awaiting headers).
```

velero 的 Supervisor Service 也會出現同樣的錯誤。

**原因**

較新版本的 vCenter 安裝 Supervisor Service 時，會從 vCenter 連到 Supervisor Control Plane 的 5000 port 做額外確認。這時有兩個常見阻礙：

- 預設會沿用 vCenter 的 proxy 設定，內網位址也被送去 proxy。
- 防火牆沒開 vCenter → Supervisor Control Plane 的 5000 port。

**解法**

- Workload Management 的 proxy 設定改為 **No proxy setting**。
- 開通防火牆：**vCenter → Supervisor Control Plane IP，TCP 5000**。
- 參考：[Broadcom KB 372640](https://knowledge.broadcom.com/external/article/372640/after-updating-supervisor-services-on-vc.html)

## 2. Proxy 連線逾時：`proxyconnect tcp ... i/o timeout`

**錯誤訊息**

```text
Service: velero.vsphere.vmware.com. Reason: ReconcileFailed.
Message: vendir: Error: Syncing directory '0' ... Fetching image:
Get "https://docker-registry.kube-system.svc:5000/v2/": proxyconnect tcp: dial tcp <proxy-ip>:3128: i/o timeout
```

**原因**

Supervisor 內部的 registry（`docker-registry.kube-system.svc`）是叢集內部位址，卻被送到 proxy，當然連不到。

**解法**

把 proxy 關掉，等待約 10 分鐘，系統會自動重新部署相關 Pod，問題就消失了。如果環境一定要用 proxy，至少要把叢集內部網域與內網網段加進 No Proxy 清單。

## 3. 啟用卡住：`context deadline exceeded`

**錯誤訊息**

```text
vSphere with Tanzu deployment fails with Supervisor Kubernetes status message
"A general system error occurred. Error message: context deadline exceeded."
```

**原因**

ESXi 主機與 Supervisor Control Plane VM 之間的 **6443 port** 沒有開通。

**解法**

開通 ESXi 主機 ↔ Supervisor Control Plane 的 TCP 6443。建議同時確認 443 是否開通，避免之後又被擋一次。可以參考原廠同名 KB。

## 4. 系統 Pod 沒有起來：`vmware-system-vmop-controller-manager is not running`

**錯誤訊息**

```text
System pod vmware-system-vmop-controller-manager-xxx-xxx in namespace vmware-system-vmop is not running
```

**解法**

登入 Supervisor Control Plane（方法見〈登入 Supervisor 與 TKC 節點〉），刪掉這個 Pod，讓它重新建立：

```bash
kubectl get pods -n vmware-system-vmop
kubectl delete pod -n vmware-system-vmop vmware-system-vmop-controller-manager-xxx-xxx
```

重建後狀態就恢復正常了。

## 5. 內網拉不到外部映像：vSphere Pod `ImagePullBackOff`

**症狀**

啟用 Tanzu 時，`vmware-system-capw` 底下的 controller 一直起不來，image 指向外部 registry，內網無法存取。

**解法：手動把映像帶進去**

```bash
# 1. 在可以連外的主機（或透過 Harbor）拉映像並打包
docker pull <registry>/cluster-api-vsphere-controller:<tag>
docker save <registry>/cluster-api-vsphere-controller:<tag> -o capv.tar

# 2. 經跳板機把檔案複製到異常的 Supervisor Control Plane
scp capv.tar root@<supervisor-control-plane-ip>:/root/

# 3. 匯入 containerd（注意 namespace 是 k8s.io）
ctr -n k8s.io images import /root/capv.tar

# 4. 修改 Deployment，讓它使用剛匯入的映像
kubectl get deployments -n vmware-system-capw
kubectl edit deployment -n vmware-system-capw capv-controller-manager
```

> 異常的 Control Plane 可能不只一台。可以從異常 Pod 所在的節點判斷要處理哪幾台，每一台都要匯入。

## 6. TKC 拉 Harbor 映像出現 `x509` 錯誤

**症狀**

TKC 建好後部署應用，`kubectl describe` 看到 `x509: certificate signed by unknown authority`。

**原因與解法**

節點不信任 Harbor 的憑證。舊做法是修改 Supervisor 上的 `TkgServiceConfiguration`，但新版本會覆蓋這個設定。現在的做法是把 CA 寫進 Cluster YAML 的 `osConfiguration.trust`，步驟見〈建立 TKC：從 vSphere Namespace 到部署 YAML〉。

如果錯誤是 **逾時** 而不是 `x509`，問題通常在網路，例如 Harbor 主機上的 Docker 網段把回程封包吃掉了，見〈重開機後連不到 Harbor：Docker 網段衝突排查〉。

## 排查順序建議

1. 先看 **Workload Management** 頁面的錯誤訊息全文。
2. 有 `timeout`、`deadline` 字眼的，先懷疑 **proxy 與防火牆**。
3. 有 Pod 名稱的，登入 Supervisor 用 `kubectl get pods -A` 找出異常的 Pod 再處理。
