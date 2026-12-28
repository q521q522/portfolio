---
title: Six Supervisor Install Errors and How to Fix Them
description: Common errors when enabling vSphere with Tanzu, with cause and fix — proxy, firewall ports, failing system Pods, offline images and Harbor certificates.
date: 2026-12-28
series: tanzu
order: 5
tags: [Tanzu, Supervisor, Troubleshooting, Proxy, Firewall]
---

Common errors when installing or reinstalling the Supervisor, each written as **message → cause → fix** so you can search by the error text.

## 1. Supervisor Service install timeout: `Client.Timeout exceeded`

**Message**

```text
Service: tkg.vsphere.vmware.com. A general system error occurred.
Error message: Get "http://localhost:1080/external-cert/http1/<supervisor-ip>/5000/v2/tkg-svs/package/...":
net/http: request canceled (Client.Timeout exceeded while awaiting headers).
```

The velero Supervisor Service fails the same way.

**Cause**

On newer vCenter releases, installing a Supervisor Service makes vCenter connect to port 5000 on the Supervisor control plane. Two things commonly get in the way:

- vCenter's proxy setting is inherited by default, so internal addresses are sent to the proxy.
- The firewall doesn't allow vCenter → Supervisor control plane on port 5000.

**Fix**

- Set Workload Management's proxy to **No proxy setting**.
- Open **vCenter → Supervisor control-plane IP, TCP 5000**.
- Reference: [Broadcom KB 372640](https://knowledge.broadcom.com/external/article/372640/after-updating-supervisor-services-on-vc.html)

## 2. Proxy timeout: `proxyconnect tcp ... i/o timeout`

**Message**

```text
Service: velero.vsphere.vmware.com. Reason: ReconcileFailed.
Message: vendir: Error: Syncing directory '0' ... Fetching image:
Get "https://docker-registry.kube-system.svc:5000/v2/": proxyconnect tcp: dial tcp <proxy-ip>:3128: i/o timeout
```

**Cause**

The Supervisor's internal registry (`docker-registry.kube-system.svc`) is a cluster-internal address, but the request was sent to the proxy.

**Fix**

Disable the proxy and wait about 10 minutes; the affected Pods are redeployed automatically. If a proxy is mandatory, at least add the cluster-internal domains and internal subnets to No Proxy.

## 3. Enablement stuck: `context deadline exceeded`

**Message**

```text
vSphere with Tanzu deployment fails with Supervisor Kubernetes status message
"A general system error occurred. Error message: context deadline exceeded."
```

**Cause**

Port **6443** is blocked between the ESXi hosts and the Supervisor control-plane VMs.

**Fix**

Open TCP 6443 between ESXi hosts and the Supervisor control plane. Check that 443 is open at the same time to avoid a second round. The vendor KB with the same title covers it.

## 4. System Pod not running: `vmware-system-vmop-controller-manager is not running`

**Message**

```text
System pod vmware-system-vmop-controller-manager-xxx-xxx in namespace vmware-system-vmop is not running
```

**Fix**

Log in to the Supervisor control plane (see *Three Ways to Log In*) and delete the Pod so it is recreated:

```bash
kubectl get pods -n vmware-system-vmop
kubectl delete pod -n vmware-system-vmop vmware-system-vmop-controller-manager-xxx-xxx
```

It came back healthy.

## 5. Air-gapped image pull: vSphere Pod `ImagePullBackOff`

**Symptom**

While enabling Tanzu, the controller in `vmware-system-capw` never started — its image pointed at an external registry the air-gapped environment could not reach.

**Fix: bring the image in by hand**

```bash
# 1. On a host with internet access (or via Harbor), pull and save
docker pull <registry>/cluster-api-vsphere-controller:<tag>
docker save <registry>/cluster-api-vsphere-controller:<tag> -o capv.tar

# 2. Copy it through the jump host to the affected control plane
scp capv.tar root@<supervisor-control-plane-ip>:/root/

# 3. Import into containerd (namespace k8s.io)
ctr -n k8s.io images import /root/capv.tar

# 4. Point the Deployment at the imported image
kubectl get deployments -n vmware-system-capw
kubectl edit deployment -n vmware-system-capw capv-controller-manager
```

> More than one control-plane VM may be affected. Check which nodes the failing Pods run on and import on each of them.

## 6. `x509` when a TKC pulls from Harbor

**Symptom**

After the TKC is up, deploying an app shows `x509: certificate signed by unknown authority` in `kubectl describe`.

**Cause and fix**

The nodes don't trust Harbor's certificate. Editing `TkgServiceConfiguration` on the Supervisor used to work, but newer releases overwrite it. Put the CA in the Cluster YAML under `osConfiguration.trust` instead — see *Creating a TKC*.

If the error is a **timeout** rather than `x509`, it is usually networking — for example a Docker subnet on the Harbor host swallowing return traffic. See *Can't Reach Harbor After a Reboot*.

## Suggested order of investigation

1. Read the full error on the **Workload Management** page.
2. Anything mentioning `timeout` or `deadline` — suspect **proxy and firewall** first.
3. Anything naming a Pod — log in to the Supervisor, `kubectl get pods -A`, and deal with the failing Pod.
