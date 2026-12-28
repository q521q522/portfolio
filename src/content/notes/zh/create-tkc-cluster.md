---
title: 建立 TKC：從 vSphere Namespace 到部署 YAML
description: 建立 Namespace、設定儲存與權限、確認可用的 TKr，再把 Harbor 憑證寫進 Cluster YAML 一次部署到位，最後別忘了開放 Pod Security。
date: 2025-09-23
series: tanzu
order: 3
tags: [Tanzu, TKC, Cluster API, Pod Security, Harbor]
---

這篇整理我建立 Tanzu Kubernetes Cluster（TKC）的完整流程，分成三段：**vCenter 端準備 → 產生正確的 YAML → 部署後開放權限**。

## 一、在 vCenter 建立 vSphere Namespace

1. 進入 **Workload Management › Namespaces**，點選「新增命名空間」。
2. **儲存區**：在 Namespace 底下新增儲存原則，例如 `k8s-storage-policy`。之後 YAML 裡的 `storageClass` 就是這個名稱。
3. **容量與使用量**：依需求限制儲存空間用量。
4. **虛擬機器服務**：
   - 「管理虛擬機器類別」：勾選允許使用的 VM Class，例如 `best-effort-small`、`best-effort-medium`。這裡決定「能選哪些」，實際使用哪個由 YAML 指定。
   - 「管理內容程式庫」：選擇存放 Kubernetes 映像的內容程式庫。
5. **權限**：
   - 申請人帳號給 **can edit**。
   - 自己的維運帳號給 **owner**。少了這一步，後面就沒有權限在這個 Namespace 部署 TKC。

## 二、產生正確的 TKC YAML

### 確認 API 版本與可用的 TKr

先登入 Supervisor，切換到 Supervisor 的 context：

```bash
kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> --insecure-skip-tls-verify
kubectl config get-contexts
kubectl config use-context <supervisor-vip>

kubectl explain cluster      # 確認 Cluster 物件支援的 apiVersion
kubectl get tkr              # 列出可用的 Tanzu Kubernetes release
```

`kubectl get tkr` 列出來的版本，才是 YAML 裡 `version` 能填的值。如果清單是空的，回頭檢查 Namespace 的內容程式庫設定。

### 準備 Harbor 的 CA 憑證

節點要能從 Harbor 拉映像，就必須信任 Harbor 的憑證。先把憑證抓下來：

```bash
echo | openssl s_client -connect harbor.example.com:443 -servername harbor.example.com -showcerts \
  | sed -ne '/-BEGIN CERTIFICATE-/,/-END CERTIFICATE-/p' > harbor.crt
```

依官方範例，憑證要 **base64 編碼兩次**才能放進 Secret：

```bash
base64 -w 0 harbor.crt | base64 -w 0 > harbor_ca.b64
```

> 早期做法是編輯 Supervisor 上的 `TkgServiceConfiguration` 加入憑證，但新版本會覆蓋這個設定。現在建議直接寫在每份 Cluster YAML 裡，跟著叢集走最穩。

### Cluster YAML 範本

```yaml
apiVersion: cluster.x-k8s.io/v1beta1
kind: Cluster
metadata:
  name: tkc-template
  namespace: ns-infra
spec:
  clusterNetwork:
    services:
      cidrBlocks: ["<service-cidr>"]        # 例如 K8s 預設的 10.96.x.x 段
    pods:
      cidrBlocks: ["<pod-cidr>"]            # 例如 Flannel 預設的 10.244.x.x 段
    serviceDomain: "cluster.local"
  topology:
    class: <cluster-class>                 # 依 kubectl explain / 官方文件確認
    version: <tkr-version>                 # 必須是 kubectl get tkr 列得出來的版本
    controlPlane:
      replicas: 1
    workers:
      machineDeployments:
        - class: node-pool
          name: worker
          replicas: 2
          variables:
            overrides:
              - name: vmClass
                value: best-effort-medium
    variables:
      - name: vmClass
        value: best-effort-medium
      - name: storageClass
        value: k8s-storage-policy          # Namespace 上設定的儲存原則
      - name: osConfiguration
        value:
          trust:
            additionalTrustedCAs:
              - caCert:
                  secretRef:
                    name: tkc-template-user-trusted-ca-secret
                    key: additional-ca-1
---
apiVersion: v1
kind: Secret
metadata:
  name: tkc-template-user-trusted-ca-secret   # 必須是 <Cluster 名稱>-user-trusted-ca-secret
  namespace: ns-infra
type: Opaque
data:
  additional-ca-1: <harbor_ca.b64 的內容>
```

三個最常出錯的地方：

- **Secret 名稱**一定要是 `<Cluster 的 metadata.name>-user-trusted-ca-secret`，系統靠名稱對應。
- **`version`** 填錯不會馬上報錯，但叢集會一直建不起來。
- **`storageClass`** 要跟 Namespace 上的儲存原則一致。

### 部署

```bash
kubectl apply -f tkc-template.yaml
kubectl get cluster -n ns-infra      # 約 20 分鐘後狀態會變成 Provisioned
```

## 三、部署完成後開放 Pod Security

新建立的 TKC 預設安全原則很嚴格，**不調整的話連一般的 Deployment 都建不出 Pod**。做法依 TKr 版本不同：

| TKr 版本 | 做法 |
|---|---|
| v1.26 以後 | 使用 Pod Security Admission，在 Namespace 加上 label |
| v1.25 以前 | 使用 PodSecurityPolicy，建立 ClusterRole 與 ClusterRoleBinding |

v1.26 以後，先登入剛建好的 TKC：

```bash
kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> \
  --tanzu-kubernetes-cluster-namespace ns-infra --tanzu-kubernetes-cluster-name tkc-template \
  --insecure-skip-tls-verify

# 只開放單一 Namespace
kubectl label --overwrite ns default pod-security.kubernetes.io/enforce=privileged
# 或一次套用到所有 Namespace（僅建議用於測試環境）
kubectl label --overwrite ns --all pod-security.kubernetes.io/enforce=privileged
```

> `privileged` 等於不限制。實務上建議依各 Namespace 的需求改用 `baseline` 或 `restricted`，只對確實需要特權的系統元件放寬。

v1.25 以前的 PSP 做法：

```yaml
kind: ClusterRole
apiVersion: rbac.authorization.k8s.io/v1
metadata:
  name: psp:vmware-system-privileged
rules:
  - apiGroups: [extensions]
    resources: [podsecuritypolicies]
    resourceNames: [vmware-system-privileged]
    verbs: [use]
---
kind: ClusterRoleBinding
apiVersion: rbac.authorization.k8s.io/v1
metadata:
  name: psp:privileged
subjects:
  - kind: Group
    name: system:authenticated
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: psp:vmware-system-privileged
  apiGroup: rbac.authorization.k8s.io
```

## 交付前的檢查清單

- [ ] `kubectl get nodes` 看到 1 台 Control Plane、2 台 Worker，狀態都是 Ready
- [ ] 部署一個測試 Pod，確認能從 Harbor 拉映像，沒有 `x509` 錯誤
- [ ] 建立一個 `LoadBalancer` Service，確認拿得到 AVI 配發的 VIP
- [ ] 申請人帳號可以登入並部署
