---
title: Helm 部署流程：custom values、dry-run 到 upgrade
description: 以一個開源 Web 應用為例，走一次完整的 Helm 部署流程：拉 chart、只寫要覆蓋的 values、先 template 與 dry-run，再安裝、升級與移除。
date: 2026-12-28
series: k8s
order: 3
tags: [Helm, Kubernetes, Tanzu, Deployment]
---

這篇以部署一個開源 Web 應用到 TKC 為例，整理一套 Helm 部署流程。重點是：**不直接改 chart 裡的 values.yaml，部署前一定先看渲染結果**。

## 一、在能連外的機器準備 chart

離線環境的跳板機無法直接連到 chart repository，所以先在可以走 proxy 的機器下載。

```powershell
# PowerShell
$env:HTTP_PROXY  = "http://proxy.example.com:3128"
$env:HTTPS_PROXY = "http://proxy.example.com:3128"
```

```bash
helm repo add demo <chart-repo-url>
helm repo update
helm pull demo/app-chart --untar     # 下載並解壓縮
```

## 二、只寫要覆蓋的設定

把 chart 內的 `values.yaml` 複製一份成 `custom-values.yaml`，然後**只留下要改的項目**，例如映像來源改成 Harbor、資源限制、Service 類型。這樣 chart 升版時，比對差異會很清楚。

## 三、先看渲染結果

```bash
# 預設值
helm template demo-app ./app-chart
# 套用自訂值，確認輸出的 YAML 符合預期
helm template demo-app ./app-chart -f custom-values.yaml
```

確認沒問題後，可以把整個 chart 打包，方便帶進離線環境：

```bash
helm package ./app-chart
```

## 四、登入 TKC 並 dry-run

```bash
kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> \
  --tanzu-kubernetes-cluster-namespace ns-infra --tanzu-kubernetes-cluster-name tkc-template \
  --insecure-skip-tls-verify

helm install demo-app ./app-chart -f custom-values.yaml \
  -n demo --create-namespace --dry-run
```

`--dry-run` 會送到叢集做驗證，但不會真的建立資源，可以提早抓到權限或 API 版本的問題。

## 五、安裝與確認

```bash
helm install demo-app ./app-chart -f custom-values.yaml -n demo --create-namespace

helm list -n demo
helm status demo-app -n demo
kubectl get pods -n demo -w        # 即時追蹤 Pod 建立過程，Ctrl+C 結束
kubectl get all -n demo
```

## 六、升級、回滾與移除

```bash
# 修改 custom-values.yaml 後重新套用
helm upgrade demo-app ./app-chart -f custom-values.yaml -n demo

# 查看歷史版本，出問題時回到上一版
helm history demo-app -n demo
helm rollback demo-app <revision> -n demo

# 移除
helm uninstall demo-app -n demo
```

## 小提醒

- 把 `custom-values.yaml` 放進 Git 版控，每一次部署都有紀錄。
- 映像來源改指向 Harbor，TKC 才拉得到；Harbor 憑證要先放進 Cluster YAML。
- Pod 起不來時先看 `kubectl describe pod`。TKC 預設的 Pod Security 很嚴格，見〈建立 TKC〉的第三段。
