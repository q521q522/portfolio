---
title: Jenkins 用 SSH Agent 在遠端主機執行指令
description: 用專用帳號與金鑰讓 Jenkins 免密碼登入遠端主機：產生金鑰、存進 Credentials、在 Pipeline 中用 sshagent 執行，並處理 host key 驗證。
date: 2026-12-29
series: automation
order: 4
tags: [Jenkins, SSH, Pipeline, Credentials]
---

很多自動化工作最後都是「到某台主機上執行一段指令」。在 Jenkins 裡最乾淨的做法，是把私鑰存進 **Credentials**，Pipeline 只在需要的地方用 **SSH Agent** 臨時載入，私鑰不會出現在腳本或建置紀錄裡。

## 1. 安裝 Plugin

安裝 **SSH Agent**（會帶入依賴）。離線環境見〈[Jenkins 離線環境的 Plugin 管理](/portfolio/notes/jenkins-offline-plugins/)〉。

## 2. 建立專用帳號與金鑰

不要直接用 root。在遠端主機建立一個專用帳號，需要提權的指令再用 sudo 限縮範圍：

```bash
# 遠端主機（192.0.2.20）
sudo useradd -m deploy
```

在任一台安全的主機產生金鑰（建議 ed25519）：

```bash
ssh-keygen -t ed25519 -f ./jenkins_deploy -C "jenkins-deploy" -N ''
ssh-copy-id -i ./jenkins_deploy.pub deploy@192.0.2.20
ssh -i ./jenkins_deploy deploy@192.0.2.20 hostname   # 應該不用輸入密碼
```

金鑰登入的細節與權限問題可參考〈[限制 SSH 來源與金鑰登入](/portfolio/notes/firewalld-ssh-access/)〉。

## 3. 存進 Jenkins Credentials

**Manage Jenkins → Credentials → System → Global credentials → Add Credentials**：

| 欄位 | 值 |
|---|---|
| Kind | SSH Username with private key |
| ID | `deploy-ssh`（Pipeline 用這個名字引用） |
| Username | `deploy` |
| Private Key | Enter directly，貼上 `jenkins_deploy` 的內容 |

存好後，把本機的私鑰檔刪掉。

## 4. 信任遠端主機的 host key

Jenkins 第一次連線時會遇到 `Host key verification failed`。不要用 `StrictHostKeyChecking=no` 一律略過，而是先把遠端主機的指紋放進 Jenkins 帳號的 `known_hosts`，並確認指紋正確：

```bash
sudo -u jenkins mkdir -p /var/lib/jenkins/.ssh
ssh-keyscan -t ed25519 192.0.2.20 | sudo -u jenkins tee -a /var/lib/jenkins/.ssh/known_hosts
ssh-keygen -lf /var/lib/jenkins/.ssh/known_hosts   # 和遠端主機上的指紋比對
```

## 5. 在 Pipeline 中使用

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

`sshagent` 區塊結束後，金鑰就從 agent 移除。

## 常見問題

| 錯誤 | 原因 |
|---|---|
| `Permission denied (publickey)` | 遠端 `~/.ssh` 權限不對（應為 700，`authorized_keys` 為 600），或帳號不對 |
| `Host key verification failed` | Jenkins 帳號的 `known_hosts` 沒有這台主機 |
| `ssh-agent` 找不到 | Jenkins agent 主機沒有安裝 OpenSSH client |
