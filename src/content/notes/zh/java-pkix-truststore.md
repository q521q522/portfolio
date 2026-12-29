---
title: PKIX path building failed：把憑證匯入「正確的」Java truststore
description: Jenkins agent 連線、Jira 與 Jenkins 互打 API 時出現 PKIX 錯誤的原因與解法：取得對方憑證、找出服務實際使用的 Java、匯入 cacerts，以及主機名稱不符的問題。
date: 2026-12-29
series: automation
order: 5
tags: [Java, Certificate, keytool, Jenkins, Jira]
---

在用內部 CA 或自簽憑證的環境，只要有 Java 程式去連 HTTPS，就很容易遇到這段錯誤：

```text
sun.security.validator.ValidatorException: PKIX path building failed:
sun.security.provider.certpath.SunCertPathBuilderException:
unable to find valid certification path to requested target
```

常見的場景：

- Jenkins agent 用 `java -jar agent.jar -url https://jenkins.example.com:8443/ ...` 連回 Jenkins。
- Jira 透過 Webhook 呼叫 Jenkins，或 Jenkins 回頭呼叫 Jira 的 REST API。

**意思是：Java 不認得對方的憑證。** Java 有自己的信任清單（truststore，通常是 `cacerts`），重點在於找到「那個服務實際使用的 Java」，把憑證放進去。

## 1. 取得對方的憑證

```bash
echo | openssl s_client -connect jenkins.example.com:8443 \
  -servername jenkins.example.com -showcerts 2>/dev/null \
  | sed -ne '/-BEGIN CERTIFICATE-/,/-END CERTIFICATE-/p' > jenkins.crt
```

先看一下內容，特別是 **SAN（主體別名）**，後面會用到：

```bash
openssl x509 -in jenkins.crt -noout -subject -issuer -dates -ext subjectAltName
```

> 如果對方的憑證是由內部 CA 簽發，**匯入 CA 憑證**會比匯入伺服器憑證好：之後換憑證不用重做。

## 2. 找出服務實際使用的 Java

同一台主機常常有好幾個 Java。例如 Jira 用的是**自己內附的 JRE**，和系統的 OpenJDK 不是同一份：

```bash
readlink -f "$(which java)"                  # 系統預設的 java
ps -ef | grep [j]ava                         # 服務實際執行的是哪個 java
ls -l /proc/<pid>/exe                        # 依 PID 確認
```

| 服務 | 常見的 Java 位置 |
|---|---|
| 系統 OpenJDK（RHEL） | `/usr/lib/jvm/java-<version>-openjdk-*/` |
| Jira 內附 JRE | `/opt/atlassian/jira/jre/` |

## 3. 匯入 truststore

### 情況 A：服務用的是 RHEL 的 OpenJDK

RHEL 的 OpenJDK，`cacerts` 是連到系統信任庫的。直接加進系統信任清單，curl 等工具也會一併生效：

```bash
sudo cp jenkins.crt /etc/pki/ca-trust/source/anchors/
sudo update-ca-trust
```

### 情況 B：服務用的是自己內附的 Java

用那份 Java 的 `keytool`，匯入它自己的 `cacerts`（預設密碼是 `changeit`）：

```bash
JAVA_HOME=/opt/atlassian/jira/jre
sudo $JAVA_HOME/bin/keytool -importcert -noprompt \
  -alias jenkins-cert -file jenkins.crt \
  -keystore $JAVA_HOME/lib/security/cacerts -storepass changeit

# 確認
sudo $JAVA_HOME/bin/keytool -list -alias jenkins-cert \
  -keystore $JAVA_HOME/lib/security/cacerts -storepass changeit
```

**匯入後要重啟服務**，Java 只在啟動時讀一次 truststore：

```bash
sudo systemctl restart jira      # 或 jenkins
```

## 4. 下一個錯誤：主機名稱不符

匯入後重新連線，可能換成這個錯誤：

```text
No subject alternative names matching IP address 192.0.2.10 found
```

憑證是發給 `jenkins.example.com` 的，但連線時用的是 IP。解法：

- **連線一律用憑證上的 FQDN**，例如 `-url https://jenkins.example.com:8443/`。
- DNS 還沒建好時，暫時在 `/etc/hosts` 加一行對應。
- 一定要用 IP 連線的話，重新簽發憑證，把 IP 放進 SAN（`IP:192.0.2.10`），見〈[Jenkins 啟用 HTTPS](/portfolio/notes/jenkins-https-keystore/)〉。

## 5. 驗證

```bash
# 系統層：不帶 -k 也不報錯
curl -sI https://jenkins.example.com:8443/
# Java 層：列出對方的憑證鏈
keytool -printcert -sslserver jenkins.example.com:8443
```

## 容易忘記的事

- **升級 Java 之後**，新版 JDK 會有新的 `cacerts`，之前手動匯入的憑證不會跟著過去。情況 A 用系統信任庫就沒有這個問題。
- 兩個系統互相呼叫時，**兩個方向都要做**：Jira 信任 Jenkins 的憑證，Jenkins 也要信任 Jira 的憑證。
