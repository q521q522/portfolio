---
title: GitLab Webhook 觸發 Jenkins Pipeline：設定步驟與 403 的正確解法
description: 推送程式碼就自動跑 Jenkins Pipeline：安裝 GitLab Plugin、從 SCM 讀 Jenkinsfile、設定 Secret Token，並排除 403 與「不允許連到本地網路」的錯誤。
date: 2026-12-29
series: automation
order: 2
tags: [Jenkins, GitLab, Webhook, CI/CD, Jenkinsfile]
---

目標：開發者把程式碼 push 到 GitLab，Jenkins 自動執行對應的 Pipeline，Pipeline 的內容就放在 repo 裡的 `Jenkinsfile`，跟著程式碼一起版控。

```text
git push → GitLab Webhook → Jenkins（/project/<job>）→ 讀取 Jenkinsfile → 執行
```

## 1. Jenkins：安裝 GitLab Plugin

在 **Manage Jenkins → Plugins** 安裝 **GitLab**（會一併帶入依賴）。離線環境請參考〈[Jenkins 離線環境的 Plugin 管理](/portfolio/notes/jenkins-offline-plugins/)〉。

## 2. Jenkins：建立 Pipeline 專案

1. **New Item → Pipeline**。
2. **Build Triggers** 勾選 **Build when a change is pushed to GitLab**，畫面會顯示這個專案的 Webhook URL，例如 `https://jenkins.example.com/project/vm-automation`，先記下來。
3. 同一區展開 **Advanced → Secret token → Generate**，把 Token 記下來。
4. **Pipeline** 區塊：
   - Definition：**Pipeline script from SCM**
   - SCM：Git，填 repo URL 與存取用的 Credentials
   - Branches to build：`*/main`
   - Script Path：`Jenkinsfile`

一個最小的 `Jenkinsfile`：

```groovy
pipeline {
  agent any
  stages {
    stage('Checkout') {
      steps { checkout scm }
    }
    stage('Lint') {
      steps { sh 'ansible-lint playbooks/' }
    }
  }
}
```

## 3. GitLab：設定 Webhook

在 repo 的 **Settings → Webhooks**：

| 欄位 | 填入 |
|---|---|
| URL | 第 2 步記下的 `https://jenkins.example.com/project/<job>` |
| Secret token | 第 2 步產生的 Token |
| Trigger | Push events（依需求加 Merge request events） |
| SSL verification | Jenkins 憑證由 GitLab 信任的 CA 簽發時保持勾選 |

存檔後按 **Test → Push events**，在 Jenkins 看到新的建置就成功了。

## 常見錯誤

### Hook executed successfully but returned HTTP 403

網路上常見的解法是到 Script Console 關掉 Jenkins 的 CSRF 保護，**不建議這樣做**，那等於替整個 Jenkins 拆掉一道防線。GitLab Plugin 的 `/project/` 端點本來就不需要 CSRF crumb，403 幾乎都是**驗證**問題：

1. **Secret token 沒填或對不上**：重新產生，兩邊貼成同一組。
2. **Manage Jenkins → System → GitLab** 中的 **Enable authentication for '/project' end-point** 是開啟的，但請求沒帶 Token。保持開啟，並確定 Token 有填。
3. 專案層級的權限設定讓匿名請求無法觸發建置：檢查授權策略，或改用帶 Token 的觸發方式。

### Invalid url given／Requests to the local network are not allowed

自建的 GitLab 預設**不允許 Webhook 打到內部 IP**。管理員到 **Admin Area → Settings → Network → Outbound requests**：

- 勾選 **Allow requests to the local network from webhooks and integrations**，或
- 更好的做法：只把 Jenkins 的位址加進 **Local IP addresses and domain names that hooks and integrations can access**。

### Webhook 有觸發，但跑的是舊的 Jenkinsfile

確認 **Branches to build** 與實際 push 的分支一致，並檢查 Script Path 大小寫。

## 小結

Pipeline 寫在 `Jenkinsfile` 跟著程式碼版控，Webhook 用 Secret Token 驗證；遇到 403 先查 Token，不要關 CSRF。
