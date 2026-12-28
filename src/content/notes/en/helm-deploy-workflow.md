---
title: "Helm in Practice: Custom Values, Dry Runs and Upgrades"
description: A full Helm workflow using an open-source web app as the example — pull the chart, override only what you need, template and dry-run first, then install, upgrade and remove.
date: 2026-12-28
series: k8s
order: 3
tags: [Helm, Kubernetes, Tanzu, Deployment]
---

A standard Helm workflow, using an open-source web app deployed to a TKC as the example. Two rules: **never edit the chart's own values.yaml, and always look at the rendered output before deploying**.

## 1. Prepare the chart on a connected machine

The jump host in the air-gapped environment can't reach chart repositories, so download on a machine that can use the proxy.

```powershell
# PowerShell
$env:HTTP_PROXY  = "http://proxy.example.com:3128"
$env:HTTPS_PROXY = "http://proxy.example.com:3128"
```

```bash
helm repo add demo <chart-repo-url>
helm repo update
helm pull demo/app-chart --untar     # download and extract
```

## 2. Override only what you change

Copy the chart's `values.yaml` to `custom-values.yaml` and **keep only the items you change** — image source pointed at Harbor, resource limits, Service type. When the chart is upgraded, the diff stays readable.

## 3. Look at the rendered output

```bash
# defaults
helm template demo-app ./app-chart
# with your overrides — check the YAML is what you expect
helm template demo-app ./app-chart -f custom-values.yaml
```

Once it looks right, package the chart to carry it into the air-gapped environment:

```bash
helm package ./app-chart
```

## 4. Log in to the TKC and dry-run

```bash
kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> \
  --tanzu-kubernetes-cluster-namespace ns-infra --tanzu-kubernetes-cluster-name tkc-template \
  --insecure-skip-tls-verify

helm install demo-app ./app-chart -f custom-values.yaml \
  -n demo --create-namespace --dry-run
```

`--dry-run` validates against the cluster without creating anything, catching permission and API-version problems early.

## 5. Install and verify

```bash
helm install demo-app ./app-chart -f custom-values.yaml -n demo --create-namespace

helm list -n demo
helm status demo-app -n demo
kubectl get pods -n demo -w        # watch Pods come up; Ctrl+C to stop
kubectl get all -n demo
```

## 6. Upgrade, roll back, remove

```bash
# after editing custom-values.yaml
helm upgrade demo-app ./app-chart -f custom-values.yaml -n demo

# history, and roll back if something breaks
helm history demo-app -n demo
helm rollback demo-app <revision> -n demo

# remove
helm uninstall demo-app -n demo
```

## Tips

- Keep `custom-values.yaml` in Git so every deployment is recorded.
- Point the image at Harbor so the TKC can pull it, with Harbor's CA already in the Cluster YAML.
- If Pods don't start, check `kubectl describe pod` first. TKC's default Pod Security is strict — see part 3 of *Creating a TKC*.
