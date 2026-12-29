---
title: "When a Connection Fails: Check DNS, Routing, Listeners, Connectivity, Then Packets"
description: "Rather than trying every tool, rule things out layer by layer: name resolution, ip route get, ss for listeners, curl or nc for connectivity, the firewall, and finally tcpdump."
date: 2026-12-29
series: linux
order: 9
tags: [Linux, Networking, tcpdump, ss, Troubleshooting]
---

"It won't connect" can live at any layer. Work through the steps below in order. The first three usually find it, and each result is something you can hand clearly to the network or security team.

The example: this host fails to reach `app.example.com:443`.

## 1. Does the name resolve correctly?

```bash
getent hosts app.example.com      # resolves the way the system does (includes /etc/hosts)
dig +short app.example.com        # asks DNS only
```

If the two differ, `/etc/hosts` usually has a stale entry.

## 2. Which interface and route will the packet use?

```bash
ip route get 192.0.2.50
# 192.0.2.50 via 192.0.2.1 dev ens192 src 192.0.2.20
```

How Linux picks a route:

1. **Longest prefix wins**: the smaller, more specific route comes first. With both `192.0.2.0/24` and `192.0.2.0/25`, traffic to `192.0.2.10` uses the `/25`.
2. With equal prefixes, the lower **metric** wins (shown by `ip route show`).

So do not guess from the table; ask the kernel with `ip route get`.

To add a static route (with NetworkManager):

```bash
sudo nmcli connection modify ens192 +ipv4.routes "198.51.100.0/24 192.0.2.1"
sudo nmcli connection up ens192
```

On Ubuntu desktop, `nmtui` → Edit a connection → Routing does the same.

## 3. Is the service really listening?

On the host running the service:

```bash
ss -lntp          # listening TCP ports and programs
ss -antp          # all TCP connections
```

| Option | Meaning |
|---|---|
| `-l` | Listening only |
| `-n` | Numbers, no name lookups (faster) |
| `-t` / `-u` | TCP / UDP |
| `-p` | Show the program |
| `-a` | Listening and established |

`netstat -lntp` works too with the same flags, but newer systems may not install it by default.

Watch the listen address: `127.0.0.1:3000` **accepts local connections only**, so nothing outside can reach it; `0.0.0.0:3000` or `*:3000` accepts every interface.

## 4. Test from the client

```bash
nc -zv app.example.com 443                  # is TCP open?
curl -v https://app.example.com/            # TLS handshake and HTTP response
curl -vk https://app.example.com/           # skip certificate checks to rule them out
curl -v --noproxy '*' https://192.0.2.50/   # make sure no proxy is involved
curl http://localhost:9100/metrics          # test a local exporter
```

Reading the result:

| Symptom | Likely cause |
|---|---|
| `Connection refused` | The packet arrived, but nothing listens on that port |
| Hangs until timeout | Dropped by a firewall on the way, or a wrong route |
| TLS error | The network works; the problem is the certificate |

## 5. The firewall

```bash
sudo firewall-cmd --list-all
```

For configuration, see [Restricting SSH and key-based login](/portfolio/en/notes/firewalld-ssh-access/). If the host firewalls are open and it still fails, ask the network team about the devices in between.

## 6. Last resort: look at the packets

```bash
sudo tcpdump -i any -nn port 443 and host 192.0.2.50
```

- `-i any`: every interface; or name one with `-i ens192`.
- `-nn`: no name or port lookups, so output is faster and easier to read.

How to read it:

- Only your own **SYN**, no reply: the packet is lost on the way, or never reaches the other side.
- A **RST** comes back: the other side got it and refused (port closed, or its firewall rejects it).
- The handshake completes and then drops: look at the application or TLS.

Capture on both ends at once to see exactly where the packets disappear.
