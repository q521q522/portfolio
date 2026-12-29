---
title: Running Commands on Remote Hosts from Jenkins with SSH Agent
description: "Give Jenkins key-based access to a remote host through a dedicated account: create a key, store it in Credentials, use sshagent in a pipeline, and handle host key verification."
date: 2026-12-29
series: automation
order: 4
tags: [Jenkins, SSH, Pipeline, Credentials]
---

A lot of automation ends with "run this on that host". The cleanest way in Jenkins is to keep the private key in **Credentials** and let the pipeline load it through **SSH Agent** only where needed, so the key never shows up in scripts or build logs.

## 1. Install the plugin

Install **SSH Agent** (dependencies come with it). Offline, see [Managing Jenkins plugins offline](/portfolio/en/notes/jenkins-offline-plugins/).

## 2. Create a dedicated account and key

Do not use root. Create a dedicated account on the remote host, and use narrowly scoped sudo for anything that needs privileges:

```bash
# Remote host (192.0.2.20)
sudo useradd -m deploy
```

Generate a key on a trusted machine (ed25519 is a good default):

```bash
ssh-keygen -t ed25519 -f ./jenkins_deploy -C "jenkins-deploy" -N ''
ssh-copy-id -i ./jenkins_deploy.pub deploy@192.0.2.20
ssh -i ./jenkins_deploy deploy@192.0.2.20 hostname   # no password prompt
```

For key login details and permission problems, see [Restricting SSH and key-based login](/portfolio/en/notes/firewalld-ssh-access/).

## 3. Store it in Jenkins Credentials

**Manage Jenkins → Credentials → System → Global credentials → Add Credentials**:

| Field | Value |
|---|---|
| Kind | SSH Username with private key |
| ID | `deploy-ssh` (the name the pipeline uses) |
| Username | `deploy` |
| Private Key | Enter directly, paste the contents of `jenkins_deploy` |

Then delete the local copy of the private key.

## 4. Trust the remote host key

The first connection from Jenkins fails with `Host key verification failed`. Rather than turning checks off with `StrictHostKeyChecking=no`, add the remote fingerprint to the Jenkins account's `known_hosts` and confirm it is correct:

```bash
sudo -u jenkins mkdir -p /var/lib/jenkins/.ssh
ssh-keyscan -t ed25519 192.0.2.20 | sudo -u jenkins tee -a /var/lib/jenkins/.ssh/known_hosts
ssh-keygen -lf /var/lib/jenkins/.ssh/known_hosts   # compare with the fingerprint on the host
```

## 5. Use it in a pipeline

```groovy
pipeline {
  agent any
  stages {
    stage('Remote check') {
      steps {
        sshagent(credentials: ['deploy-ssh']) {
          sh '''
            ssh deploy@192.0.2.20 "hostname && uptime"
            scp ./report.txt deploy@192.0.2.20:/tmp/
          '''
        }
      }
    }
  }
}
```

When the `sshagent` block ends, the key is removed from the agent.

## Common problems

| Error | Cause |
|---|---|
| `Permission denied (publickey)` | Wrong permissions on the remote `~/.ssh` (700, and 600 for `authorized_keys`), or the wrong account |
| `Host key verification failed` | The host is missing from the Jenkins account's `known_hosts` |
| `ssh-agent` not found | The OpenSSH client is not installed on the Jenkins agent |
