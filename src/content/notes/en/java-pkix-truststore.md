---
title: "PKIX path building failed: Importing the Certificate into the Right Java Truststore"
description: "Why Jenkins agents and Jira-to-Jenkins calls fail with PKIX errors, and the fix: fetch the peer certificate, find the Java the service really uses, import it into cacerts, and deal with host name mismatches."
date: 2026-12-29
series: automation
order: 5
tags: [Java, Certificate, keytool, Jenkins, Jira]
---

With an internal CA or self-signed certificates, any Java program that opens an HTTPS connection can hit this:

```text
sun.security.validator.ValidatorException: PKIX path building failed:
sun.security.provider.certpath.SunCertPathBuilderException:
unable to find valid certification path to requested target
```

Typical places:

- A Jenkins agent connecting back with `java -jar agent.jar -url https://jenkins.example.com:8443/ ...`.
- Jira calling Jenkins through a webhook, or Jenkins calling Jira's REST API.

**It means Java does not trust the other side's certificate.** Java has its own trust list (a truststore, usually `cacerts`). The key is to find **the Java that service actually runs on** and put the certificate there.

## 1. Fetch the peer certificate

```bash
echo | openssl s_client -connect jenkins.example.com:8443 \
  -servername jenkins.example.com -showcerts 2>/dev/null \
  | sed -ne '/-BEGIN CERTIFICATE-/,/-END CERTIFICATE-/p' > jenkins.crt
```

Look at it, especially the **SAN (subject alternative names)**, which matters later:

```bash
openssl x509 -in jenkins.crt -noout -subject -issuer -dates -ext subjectAltName
```

> If the certificate comes from an internal CA, **import the CA certificate** instead of the server certificate, so renewals need no rework.

## 2. Find the Java the service uses

A host often has several. Jira, for instance, runs on **its own bundled JRE**, not the system OpenJDK:

```bash
readlink -f "$(which java)"                  # the system default java
ps -ef | grep [j]ava                         # which java the service runs
ls -l /proc/<pid>/exe                        # confirm by PID
```

| Service | Usual Java location |
|---|---|
| System OpenJDK (RHEL) | `/usr/lib/jvm/java-<version>-openjdk-*/` |
| Jira's bundled JRE | `/opt/atlassian/jira/jre/` |

## 3. Import into the truststore

### Case A: the service uses RHEL's OpenJDK

On RHEL, OpenJDK's `cacerts` is linked to the system trust store. Add the certificate there and curl and other tools pick it up too:

```bash
sudo cp jenkins.crt /etc/pki/ca-trust/source/anchors/
sudo update-ca-trust
```

### Case B: the service bundles its own Java

Use that Java's `keytool` and its own `cacerts` (default password `changeit`):

```bash
JAVA_HOME=/opt/atlassian/jira/jre
sudo $JAVA_HOME/bin/keytool -importcert -noprompt \
  -alias jenkins-cert -file jenkins.crt \
  -keystore $JAVA_HOME/lib/security/cacerts -storepass changeit

# Check
sudo $JAVA_HOME/bin/keytool -list -alias jenkins-cert \
  -keystore $JAVA_HOME/lib/security/cacerts -storepass changeit
```

**Restart the service afterwards.** Java reads the truststore only at start-up:

```bash
sudo systemctl restart jira      # or jenkins
```

## 4. The next error: host name mismatch

After the import, the connection may fail differently:

```text
No subject alternative names matching IP address 192.0.2.10 found
```

The certificate was issued to `jenkins.example.com`, but the connection uses an IP. Fixes:

- **Always connect with the FQDN on the certificate**, for example `-url https://jenkins.example.com:8443/`.
- Until DNS is in place, add a line to `/etc/hosts`.
- If you must connect by IP, reissue the certificate with the IP in the SAN (`IP:192.0.2.10`); see [Enabling HTTPS on Jenkins](/portfolio/en/notes/jenkins-https-keystore/).

## 5. Verify

```bash
# System level: no error without -k
curl -sI https://jenkins.example.com:8443/
# Java level: print the peer chain
keytool -printcert -sslserver jenkins.example.com:8443
```

## Easy to forget

- **After a Java upgrade**, the new JDK has a fresh `cacerts`, and certificates imported by hand do not carry over. Case A avoids this by using the system trust store.
- When two systems call each other, **do both directions**: Jira trusts Jenkins, and Jenkins trusts Jira.
