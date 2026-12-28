---
title: Three Ways to Log In to the Supervisor and TKC Nodes
description: Troubleshooting often means getting onto a node. Root login to the Supervisor control plane, and TKC node login by private key (recommended) or password.
date: 2025-07-25
series: tanzu
order: 4
tags: [Tanzu, SSH, Troubleshooting]
---

Most work is done with `kubectl`, but image imports, routing and certificate problems mean logging in to a node. All three methods start **from the jump host**.

## 1. Supervisor control-plane VM

The Supervisor root password isn't shown in the UI; you get it from vCenter.

1. SSH to the vCenter Appliance and run the bundled script:

   ```bash
   /usr/lib/vmware-wcp/decryptK8Pwd.py
   ```

   The output includes the control-plane IP and root password.
2. Connect from the jump host:

   ```bash
   ssh root@<supervisor-control-plane-ip>
   ```

> This password is very powerful. Close the session when done and never write it down.

## 2. TKC node with a private key (recommended)

Example: a node of `tkc-template` in `ns-infra`.

1. Log in to the TKC's namespace:

   ```bash
   kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> \
     --tanzu-kubernetes-cluster-namespace ns-infra --insecure-skip-tls-verify
   ```

2. Extract the key from the Secret (named `<cluster-name>-ssh`):

   ```bash
   kubectl get secret tkc-template-ssh -o jsonpath='{.data.ssh-privatekey}' | base64 -d > tkc_id_rsa
   chmod 400 tkc_id_rsa
   ```

3. Find the node IP in vCenter and log in as `vmware-system-user`:

   ```bash
   ssh -i tkc_id_rsa vmware-system-user@<node-ip>
   ```

4. Remove the key afterwards: `shred -u tkc_id_rsa`.

## 3. TKC node with a password

Same steps, but read the password instead (Secret `<cluster-name>-ssh-password`):

```bash
kubectl get secret tkc-template-ssh-password -o jsonpath='{.data.ssh-passwordkey}' | base64 -d; echo
ssh vmware-system-user@<node-ip>
```

> In my testing, password login worked on older TKrs but often fails on newer ones, so I now always use the key.

## Which one do I need?

| Task | Log in to |
|---|---|
| Supervisor system Pod failing, manual image import | Supervisor control plane |
| Worker can't pull images, checking routes or certificates | TKC node |
| Running the CIS node audit script | TKC node (needs sudo) |
