---
title: "Forwarding File Logs with rsyslog: imfile, Per-Host Folders and logrotate"
description: When an application only writes text files, rsyslog's imfile can read them and forward them to a central host that files them per source host, with logrotate keeping disk use in check.
date: 2026-12-29
series: monitoring
order: 4
tags: [rsyslog, Syslog, Logging, logrotate, Linux]
---

Not every application speaks syslog; many just write text files. You do not always need another agent: **rsyslog**, which ships with RHEL, can read the file, forward it and store it centrally.

```text
[Client] /var/log/myapp/*.log ──imfile──▶ rsyslog ──TCP 514──▶ [Server] /var/log/remote/<host>/app.log
```

From the central host, tools such as Filebeat or Logstash can take the logs on to a search platform.

## Server (receiving)

### 1. Listen

Create `/etc/rsyslog.d/10-receiver.conf`:

```text
module(load="imtcp")
input(type="imtcp" port="514")

# If you also need UDP
module(load="imudp")
input(type="imudp" port="514")
```

**Prefer TCP.** UDP does not guarantee delivery, so a busy network drops messages without any error.

### 2. One folder per source host

In the same file:

```text
template(name="PerHostApp" type="string"
         string="/var/log/remote/%HOSTNAME%/app.log")

if $programname == 'app_log' then {
  action(type="omfile" dynaFile="PerHostApp")
  stop
}
```

- `%HOSTNAME%` becomes the sending host's name, so each host gets its own folder automatically.
- `stop` keeps these messages out of the local `/var/log/messages`.

### 3. Firewall and restart

```bash
sudo rsyslogd -N1                       # check the configuration syntax
sudo firewall-cmd --permanent --add-port=514/tcp --add-port=514/udp
sudo firewall-cmd --reload
sudo systemctl restart rsyslog
```

## Client (sending)

Create `/etc/rsyslog.d/20-app-forward.conf`:

```text
module(load="imfile")

input(type="imfile"
      File="/var/log/myapp/*.log"
      Tag="app_log:"
      Facility="local5")

local5.* action(type="omfwd" target="logs.example.com" port="514" protocol="tcp"
                queue.type="LinkedList" queue.filename="fwd_app"
                action.resumeRetryCount="-1")
```

- `Tag` must match the `$programname` the server checks (the part before the colon).
- The `queue.*` options hold messages locally while the server is unreachable and send them once it is back, so nothing is lost.
- rsyslog must be able to read the files: folders need execute permission, and files at least 644.
- **Do not watch `/tmp`**: it is cleaned regularly, and some services have a private `/tmp` of their own.

```bash
sudo rsyslogd -N1 && sudo systemctl restart rsyslog
```

## Test

```bash
# Client
echo "hello rsyslog $(date)" | sudo tee -a /var/log/myapp/test.log
# Server
sudo tail -f /var/log/remote/*/app.log
```

If nothing arrives, check in order: errors in `journalctl -u rsyslog` on the client, whether the server is listening (`ss -lntp | grep 514`), then any firewall in between.

## logrotate: keep the server's disk from filling up

The central host receives everyone's logs, so rotation is a must. Create `/etc/logrotate.d/remote-app`:

```text
/var/log/remote/*/app.log {
    daily
    rotate 7
    compress
    missingok
    notifempty
    sharedscripts
    postrotate
        /usr/bin/systemctl kill -s HUP rsyslog.service >/dev/null 2>&1 || true
    endscript
}
```

```bash
sudo logrotate -d /etc/logrotate.d/remote-app   # dry run, files untouched
```

`postrotate` sends a HUP so rsyslog reopens its files; otherwise it keeps writing to the renamed old file.
