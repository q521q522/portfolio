---
title: "Enabling HTTPS on Jenkins: A Self-Signed Certificate, a Java Keystore and the Service"
description: Create a certificate with a SAN using openssl, convert it to PKCS12 and then a Java keystore, switch Jenkins to HTTPS only with a systemd override, and keep the old keystore for rollback.
date: 2026-12-29
series: automation
order: 6
tags: [Jenkins, HTTPS, Certificate, keytool, systemd]
---

Jenkins installed from the RPM supports HTTPS out of the box. All it needs is a **Java keystore (JKS)** and a pointer to it.

> In production, use a certificate from your internal CA; a self-signed one shows the flow here. Either way, **the SAN must contain the names people actually connect with**.

## 1. Create the certificate and key

```bash
mkdir ~/jenkins-cert && cd ~/jenkins-cert
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -keyout jenkins.key -out jenkins.crt \
  -subj "/CN=jenkins.example.com" \
  -addext "subjectAltName=DNS:jenkins.example.com,IP:192.0.2.10"
```

Browsers and Java now reject a certificate with a CN but no SAN.

## 2. Convert to PKCS12, then JKS

```bash
openssl pkcs12 -export -in jenkins.crt -inkey jenkins.key \
  -name jenkins -out jenkins.p12 -passout pass:'<keystore-password>'

keytool -importkeystore \
  -srckeystore jenkins.p12 -srcstoretype PKCS12 -srcstorepass '<keystore-password>' \
  -destkeystore jenkins.jks -deststorepass '<keystore-password>' -alias jenkins

keytool -list -v -keystore jenkins.jks -storepass '<keystore-password>' | head -20
```

## 3. Put it in place and keep the old one

```bash
sudo mv /var/lib/jenkins/jenkins.jks /var/lib/jenkins/jenkins.jks.old 2>/dev/null
sudo install -o jenkins -g jenkins -m 640 jenkins.jks /var/lib/jenkins/jenkins.jks
```

## 4. Configure the service with an override

**Do not edit `/usr/lib/systemd/system/jenkins.service`**; a package update overwrites it. Use a drop-in:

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

- `JENKINS_PORT=-1` turns HTTP off and leaves only HTTPS.
- The override lives in `/etc/systemd/system/jenkins.service.d/override.conf` and contains a password, so make it mode 600.

```bash
sudo chmod 600 /etc/systemd/system/jenkins.service.d/override.conf
sudo firewall-cmd --permanent --add-port=8443/tcp && sudo firewall-cmd --reload
sudo systemctl daemon-reload && sudo systemctl restart jenkins
```

## 5. Verify and tidy up

```bash
openssl s_client -connect jenkins.example.com:8443 -servername jenkins.example.com </dev/null \
  | openssl x509 -noout -subject -ext subjectAltName
```

- Set **Manage Jenkins → System → Jenkins URL** to `https://jenkins.example.com:8443/`, or links in emails and webhooks keep the old address.
- Every system that calls Jenkins (Jira, agents, GitLab) must trust the certificate; see [PKIX path building failed](/portfolio/en/notes/java-pkix-truststore/).

## Rollback

If the service does not start, check `journalctl -u jenkins -e` first. A wrong keystore password or file permission is the usual cause. To go back to the old certificate:

```bash
sudo mv /var/lib/jenkins/jenkins.jks.old /var/lib/jenkins/jenkins.jks
sudo systemctl restart jenkins
```
