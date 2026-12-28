---
title: 離線環境的 Docker：Proxy、私有 CA 與第一個 Dockerfile
description: 讓 Docker daemon 走 proxy、信任內部 CA 簽發的憑證，再用 Dockerfile 打包第一個映像並推到 Harbor。
date: 2026-12-28
series: container
order: 2
tags: [Docker, Dockerfile, Proxy, Certificate]
---

在離線環境（只能透過 proxy 連外）使用 Docker，第一步通常不是寫 Dockerfile，而是先處理 **proxy** 和 **憑證**。

## 讓 Docker daemon 走 proxy

`docker pull` 是由 Docker daemon 去下載的，所以在 shell 設定 `HTTP_PROXY` 沒有用，要設定在 systemd 服務上。

```bash
sudo mkdir -p /etc/systemd/system/docker.service.d
sudo vi /etc/systemd/system/docker.service.d/proxy.conf
```

```ini
[Service]
Environment="HTTP_PROXY=http://proxy.example.com:3128"
Environment="HTTPS_PROXY=http://proxy.example.com:3128"
Environment="NO_PROXY=localhost,127.0.0.1,.example.com,<內部網段>"
```

```bash
sudo systemctl daemon-reload
sudo systemctl restart docker
sudo docker info | grep -i proxy     # 確認設定已生效
```

> `NO_PROXY` 一定要列入內部網段與內部網域，否則連內部的 Harbor 也會被送去 proxy。

**`docker build` 也要 proxy**：建置過程中執行 `apk add`、`pip install` 這類指令時，需要額外傳入 build args：

```bash
docker build --build-arg HTTP_PROXY=http://proxy.example.com:3128 \
             --build-arg HTTPS_PROXY=http://proxy.example.com:3128 -t my-web-app:v1 .
```

在 Windows 的 PowerShell 裡，則可以先設定環境變數：

```powershell
$env:HTTP_PROXY  = "http://proxy.example.com:3128"
$env:HTTPS_PROXY = "http://proxy.example.com:3128"
```

## 解決 `x509: certificate signed by unknown authority`

連到用內部 CA 簽發憑證的 registry 時，Docker 不認得這個 CA，就會出現這個錯誤。解法是讓 Docker 信任它，**不建議**用 `insecure-registries` 跳過驗證。

只讓 Docker 信任某個 registry：

```bash
sudo mkdir -p /etc/docker/certs.d/harbor.example.com
sudo cp internal-ca.crt /etc/docker/certs.d/harbor.example.com/ca.crt
```

或者讓整台主機都信任這個 CA（RHEL 系列）：

```bash
sudo cp internal-ca.crt /etc/pki/ca-trust/source/anchors/
sudo update-ca-trust
sudo systemctl restart docker
```

## 第一個 Dockerfile

用一個簡單的靜態網頁，練習從建立到執行的完整流程。

**1. 建立工作目錄與網頁**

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

**2. 撰寫 Dockerfile**

```dockerfile
# 基礎映像檔：輕量的 Alpine 版 Nginx
FROM nginx:alpine
# 把網頁複製到 Nginx 預設的網頁目錄
COPY index.html /usr/share/nginx/html/index.html
# 宣告容器對外監聽的 port（僅為說明用途）
EXPOSE 80
# nginx:alpine 預設就會以前景模式執行 Nginx，不需要再寫 CMD
```

**3. 建立並執行**

```bash
docker build -t my-web-app:v1 .
docker run -d -p 8080:80 --name web my-web-app:v1
curl http://localhost:8080
```

**4. 推送到 Harbor**

```bash
docker login harbor.example.com
docker tag my-web-app:v1 harbor.example.com/library/my-web-app:v1
docker push harbor.example.com/library/my-web-app:v1
```

推上 Harbor 之後，TKC 就能直接從 Harbor 拉取這個映像了。
