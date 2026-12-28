---
title: "Creating a TKC: From vSphere Namespace to Cluster YAML"
description: Create the namespace, set storage and permissions, find the available TKr, bake the Harbor CA into the Cluster YAML, then relax Pod Security after deployment.
date: 2026-12-28
series: tanzu
order: 3
tags: [Tanzu, TKC, Cluster API, Pod Security, Harbor]
---

The full workflow for creating a Tanzu Kubernetes Cluster (TKC), in three parts: **prepare vCenter → produce a correct YAML → open up permissions after deployment**.

## 1. Create the vSphere Namespace in vCenter

1. Go to **Workload Management › Namespaces** and create a namespace.
2. **Storage**: add a storage policy, e.g. `k8s-storage-policy`. This becomes `storageClass` in the YAML.
3. **Capacity and usage**: limit storage as required.
4. **VM Service**:
   - *Manage VM classes*: tick the allowed classes, e.g. `best-effort-small`, `best-effort-medium`. This defines what *may* be used; the YAML picks one.
   - *Manage content libraries*: select the library holding Kubernetes images.
5. **Permissions**:
   - The requester's account gets **can edit**.
   - Your own operations account gets **owner** — without it you cannot deploy a TKC into this namespace.

## 2. Produce a correct TKC YAML

### Check the API version and available TKrs

Log in to the Supervisor and switch to its context:

```bash
kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> --insecure-skip-tls-verify
kubectl config get-contexts
kubectl config use-context <supervisor-vip>

kubectl explain cluster      # supported apiVersion for Cluster
kubectl get tkr              # available Tanzu Kubernetes releases
```

Only versions listed by `kubectl get tkr` are valid for `version` in the YAML. If the list is empty, check the namespace's content library.

### Prepare the Harbor CA

Nodes must trust Harbor's certificate to pull images. Fetch it:

```bash
echo | openssl s_client -connect harbor.example.com:443 -servername harbor.example.com -showcerts \
  | sed -ne '/-BEGIN CERTIFICATE-/,/-END CERTIFICATE-/p' > harbor.crt
```

Following the official example, the certificate is **base64-encoded twice** before going into the Secret:

```bash
base64 -w 0 harbor.crt | base64 -w 0 > harbor_ca.b64
```

> The old approach was editing `TkgServiceConfiguration` on the Supervisor, but newer releases overwrite it. Put the CA in every Cluster YAML instead so it travels with the cluster.

### Cluster YAML template

```yaml
apiVersion: cluster.x-k8s.io/v1beta1
kind: Cluster
metadata:
  name: tkc-template
  namespace: ns-infra
spec:
  clusterNetwork:
    services:
      cidrBlocks: ["<service-cidr>"]        # e.g. the K8s default 10.96.x.x range
    pods:
      cidrBlocks: ["<pod-cidr>"]            # e.g. the Flannel default 10.244.x.x range
    serviceDomain: "cluster.local"
  topology:
    class: <cluster-class>                 # confirm via kubectl explain / docs
    version: <tkr-version>                 # must appear in kubectl get tkr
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
        value: k8s-storage-policy          # the namespace's storage policy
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
  name: tkc-template-user-trusted-ca-secret   # must be <cluster-name>-user-trusted-ca-secret
  namespace: ns-infra
type: Opaque
data:
  additional-ca-1: <contents of harbor_ca.b64>
```

The three most common mistakes:

- The **Secret name** must be `<Cluster metadata.name>-user-trusted-ca-secret`; it is matched by name.
- A wrong **`version`** doesn't fail immediately — the cluster simply never finishes.
- **`storageClass`** must match the namespace's storage policy.

### Deploy

```bash
kubectl apply -f tkc-template.yaml
kubectl get cluster -n ns-infra      # Provisioned after roughly 20 minutes
```

## 3. Relax Pod Security after deployment

A new TKC is locked down by default — **without changes, even a plain Deployment cannot create Pods**. The fix depends on the TKr version:

| TKr version | Approach |
|---|---|
| v1.26 and later | Pod Security Admission — label the namespaces |
| v1.25 and earlier | PodSecurityPolicy — create a ClusterRole and ClusterRoleBinding |

For v1.26+, log in to the new TKC first:

```bash
kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> \
  --tanzu-kubernetes-cluster-namespace ns-infra --tanzu-kubernetes-cluster-name tkc-template \
  --insecure-skip-tls-verify

# a single namespace
kubectl label --overwrite ns default pod-security.kubernetes.io/enforce=privileged
# or every namespace at once (test environments only)
kubectl label --overwrite ns --all pod-security.kubernetes.io/enforce=privileged
```

> `privileged` means no restriction. In practice, prefer `baseline` or `restricted` per namespace and relax only for system components that truly need it.

The PSP approach for v1.25 and earlier:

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

## Hand-over checklist

- [ ] `kubectl get nodes` shows 1 control plane and 2 workers, all Ready
- [ ] A test Pod pulls from Harbor without `x509` errors
- [ ] A `LoadBalancer` Service receives a VIP from AVI
- [ ] The requester can log in and deploy
