---
title: "Can't Reach Harbor After a Reboot: Docker Subnet Conflict"
description: Docker's auto-assigned bridge subnet overlapped an existing subnet and the host sent replies into the bridge. Finding it with tcpdump and the route table, then pinning Docker's ranges.
date: 2026-12-28
series: harbor
order: 2
tags: [Harbor, Docker, Networking, Troubleshooting]
---

After the Harbor host rebooted, clients in one internal subnet suddenly couldn't reach Harbor while everyone else could. A textbook **Docker subnet vs existing subnet conflict**.

## Symptom

- After a reboot, clients from one internal subnet couldn't reach Harbor.
- Clients in other subnets worked fine.

## Investigation

**1. Check Harbor's access log: are requests arriving?**

```bash
tail -f /var/log/harbor/portal.log
```

**2. Check with tcpdump whether packets reach the host**

```bash
sudo tcpdump -i any port 443
```

Packets were arriving, so it wasn't the firewall. The problem was the **return path**.

**3. Look at the route table**

```bash
ip route        # or route -n
```

After the reboot Docker had given Harbor's compose network (`harbor_harbor`) a range that overlapped the clients' subnet. Replies to those clients were routed into the Docker bridge instead of out of the physical NIC.

![Docker bridge networking and NAT](/portfolio/images/notes/k8s-docker-bridge.svg)

## Why it happens

Docker's default bridge is `172.17.x.x`, and each new user-defined network takes the next range: `172.17`, `172.18`, `172.19`… Private networks (RFC 1918) often use `172.16.x.x`–`172.31.x.x` too, and any overlap produces "some subnets can't connect".

## Fix

**Quick workaround**: create an extra network with `docker network create` to occupy the conflicting range. After a restart, `harbor_harbor` got a different range.

**Better**: give Docker ranges that can't collide with your network.

Option 1: set default address pools in `/etc/docker/daemon.json` so every auto-created network draws from them:

```json
{
  "bip": "<range for docker0, e.g. x.x.x.1/24>",
  "default-address-pools": [
    { "base": "<non-conflicting range>/16", "size": 24 }
  ]
}
```

Option 2: pin only Harbor's network, in Harbor's `docker-compose.yml` or by pre-creating it:

```bash
docker network create --driver=bridge \
  --subnet=<non-conflicting range>/16 --ip-range=<range>/24 --gateway=<gateway-ip> harbor
```

Then `docker compose down && docker compose up -d` and confirm `ip route` no longer shows the conflicting range.

## Same problem: TKC can't pull from Harbor

After building a TKC, workers timed out pulling from Harbor, with the same root cause:

1. `curl` to Harbor from a worker got no response.
2. `tcpdump` on Harbor showed the packets arriving, so the Harbor host couldn't reply.
3. `route -n` showed Docker's `172.17.x.x` route covering the TKC workload subnet.
4. A more specific route sent workload traffic out of the physical NIC:

   ```bash
   ip route add <workload-cidr> dev ens160 metric 100
   ```

That is a stopgap and disappears on reboot. The real fix is moving Docker's ranges as above.
