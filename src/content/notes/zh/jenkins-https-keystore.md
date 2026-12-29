---
title: Jenkins 啟用 HTTPS：自簽憑證轉 Java Keystore 並設定服務
description: 用 openssl 產生含 SAN 的憑證、轉成 PKCS12 再轉成 Java Keystore，用 systemd override 讓 Jenkins 只走 HTTPS，並保留舊憑證方便回退。
date: 2026-12-29
series: automation
order: 6
tags: [Jenkins, HTTPS, Certificate, keytool, systemd]
---

用 RPM 安裝的 Jenkins 內建 HTTPS 支援，只要準備好一份 **Java Keystore（JKS）**，再告訴服務去哪裡讀就好。

> 正式環境建議用內部 CA 簽發的憑證，這裡用自簽憑證示範流程。不管哪一種，**SAN 都要包含使用者實際連線的名稱**。

## 1. 產生憑證與私鑰

```bash
mkdir ~/jenkins-cert && cd ~/jenkins-cert
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -keyout jenkins.key -out jenkins.crt \
  -subj "/CN=jenkins.example.com" \
  -addext "subjectAltName=DNS:jenkins.example.com,IP:192.0.2.10"
```

只寫 CN、沒有 SAN 的憑證，現在的瀏覽器與 Java 都會判定名稱不符。

## 2. 轉成 PKCS12，再轉成 JKS

```bash
openssl pkcs12 -export -in jenkins.crt -inkey jenkins.key \
  -name jenkins -out jenkins.p12 -passout pass:'<keystore-password>'

keytool -importkeystore \
  -srckeystore jenkins.p12 -srcstoretype PKCS12 -srcstorepass '<keystore-password>' \
  -destkeystore jenkins.jks -deststorepass '<keystore-password>' -alias jenkins

keytool -list -v -keystore jenkins.jks -storepass '<keystore-password>' | head -20
```

## 3. 放到 Jenkins 目錄，保留舊檔

```bash
sudo mv /var/lib/jenkins/jenkins.jks /var/lib/jenkins/jenkins.jks.old 2>/dev/null
sudo install -o jenkins -g jenkins -m 640 jenkins.jks /var/lib/jenkins/jenkins.jks
```

## 4. 用 override 設定服務

**不要直接改 `/usr/lib/systemd/system/jenkins.service`**，套件升級時會被蓋掉。用 drop-in：

```bash
sudo systemctl edit jenkins
```

```ini
[Service]
Environment="JENKINS_PORT=-1"
Environment="JENKINS_HTTPS_PORT=8443"
Environment="JENKINS_HTTPS_KEYSTORE=/var/lib/jenkins/jenkins.jks"
Environment="JENKINS_HTTPS_KEYSTORE_PASSWORD=<keystore-password>"
```

- `JENKINS_PORT=-1` 關閉 HTTP，只留 HTTPS。
- override 檔放在 `/etc/systemd/system/jenkins.service.d/override.conf`，裡面有密碼，權限設為 600。

```bash
sudo chmod 600 /etc/systemd/system/jenkins.service.d/override.conf
sudo firewall-cmd --permanent --add-port=8443/tcp && sudo firewall-cmd --reload
sudo systemctl daemon-reload && sudo systemctl restart jenkins
```

## 5. 驗證與收尾

```bash
openssl s_client -connect jenkins.example.com:8443 -servername jenkins.example.com </dev/null \
  | openssl x509 -noout -subject -ext subjectAltName
```

- 到 **Manage Jenkins → System → Jenkins URL** 改成 `https://jenkins.example.com:8443/`，不然通知信與 Webhook 裡的連結還是舊網址。
- 其他會呼叫 Jenkins 的系統（Jira、agent、GitLab）都要信任這張憑證，見〈[PKIX path building failed](/portfolio/notes/java-pkix-truststore/)〉。

## 回退

服務起不來時，先看 `journalctl -u jenkins -e`，最常見的是 keystore 密碼錯誤或檔案權限不對。要回到舊憑證：

```bash
sudo mv /var/lib/jenkins/jenkins.jks.old /var/lib/jenkins/jenkins.jks
sudo systemctl restart jenkins
```
