---
title: "Docker in an Air-Gapped Environment: Proxy, Private CA and a First Dockerfile"
description: Route the Docker daemon through a proxy, trust certificates from an internal CA, then package a first image and push it to Harbor.
date: 2026-12-28
series: container
order: 2
tags: [Docker, Dockerfile, Proxy, Certificate]
---

In an air-gapped environment (outbound only through a proxy) the first step with Docker usually isn't writing a Dockerfile; it's sorting out the **proxy** and **certificates**.

## Route the Docker daemon through a proxy

`docker pull` is performed by the daemon, so setting `HTTP_PROXY` in your shell does nothing. Configure the systemd service instead:

```bash
sudo mkdir -p /etc/systemd/system/docker.service.d
sudo vi /etc/systemd/system/docker.service.d/proxy.conf
```

```ini
[Service]
Environment="HTTP_PROXY=http://proxy.example.com:3128"
Environment="HTTPS_PROXY=http://proxy.example.com:3128"
Environment="NO_PROXY=localhost,127.0.0.1,.example.com,<internal-subnets>"
```

```bash
sudo systemctl daemon-reload
sudo systemctl restart docker
sudo docker info | grep -i proxy     # confirm it took effect
```

> Put internal subnets and domains in `NO_PROXY`, or even your internal Harbor gets sent to the proxy.

**`docker build` needs it too**: steps like `apk add` or `pip install` need build args:

```bash
docker build --build-arg HTTP_PROXY=http://proxy.example.com:3128 \
             --build-arg HTTPS_PROXY=http://proxy.example.com:3128 -t my-web-app:v1 .
```

On Windows PowerShell, set environment variables first:

```powershell
$env:HTTP_PROXY  = "http://proxy.example.com:3128"
$env:HTTPS_PROXY = "http://proxy.example.com:3128"
```

## Fixing `x509: certificate signed by unknown authority`

A registry with a certificate from an internal CA triggers this because Docker doesn't know the CA. Make Docker trust it, and **don't** skip verification with `insecure-registries`.

Trust it for one registry only:

```bash
sudo mkdir -p /etc/docker/certs.d/harbor.example.com
sudo cp internal-ca.crt /etc/docker/certs.d/harbor.example.com/ca.crt
```

Or trust it host-wide (RHEL family):

```bash
sudo cp internal-ca.crt /etc/pki/ca-trust/source/anchors/
sudo update-ca-trust
sudo systemctl restart docker
```

## A first Dockerfile

A simple static page to practise the whole build-and-run flow.

**1. Working directory and page**

```bash
mkdir docker-demo && cd docker-demo
```

```html
<!-- index.html -->
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>My First Docker App</title></head>
<body><h1>Hello from my Docker container!</h1></body>
</html>
```

**2. Dockerfile**

```dockerfile
# Base image: lightweight Alpine-based Nginx
FROM nginx:alpine
# Copy the page into Nginx's default web root
COPY index.html /usr/share/nginx/html/index.html
# Document the listening port (informational only)
EXPOSE 80
# nginx:alpine already runs Nginx in the foreground; no CMD needed
```

**3. Build and run**

```bash
docker build -t my-web-app:v1 .
docker run -d -p 8080:80 --name web my-web-app:v1
curl http://localhost:8080
```

**4. Push to Harbor**

```bash
docker login harbor.example.com
docker tag my-web-app:v1 harbor.example.com/library/my-web-app:v1
docker push harbor.example.com/library/my-web-app:v1
```

Once in Harbor, the image can be pulled straight from Harbor by TKCs.
