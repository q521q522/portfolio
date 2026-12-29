---
title: "Triggering Jenkins Pipelines from a GitLab Webhook, and the Right Fix for 403"
description: "Run a Jenkins pipeline on every push: install the GitLab plugin, load the Jenkinsfile from SCM, set a secret token, and fix 403 and \"requests to the local network are not allowed\"."
date: 2026-12-29
series: automation
order: 2
tags: [Jenkins, GitLab, Webhook, CI/CD, Jenkinsfile]
---

The goal: a developer pushes to GitLab, Jenkins runs the matching pipeline, and the pipeline itself lives in the repo's `Jenkinsfile`, versioned with the code.

```text
git push → GitLab webhook → Jenkins (/project/<job>) → read Jenkinsfile → run
```

## 1. Jenkins: install the GitLab plugin

Under **Manage Jenkins → Plugins**, install **GitLab** (dependencies come with it). Offline, see [Managing Jenkins plugins offline](/portfolio/en/notes/jenkins-offline-plugins/).

## 2. Jenkins: create the pipeline job

1. **New Item → Pipeline**.
2. Under **Build Triggers**, tick **Build when a change is pushed to GitLab**. The page shows the job's webhook URL, such as `https://jenkins.example.com/project/vm-automation`. Note it down.
3. In the same section, open **Advanced → Secret token → Generate** and note the token.
4. In the **Pipeline** section:
   - Definition: **Pipeline script from SCM**
   - SCM: Git, with the repo URL and credentials
   - Branches to build: `*/main`
   - Script Path: `Jenkinsfile`

A minimal `Jenkinsfile`:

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

## 3. GitLab: add the webhook

In the repo, open **Settings → Webhooks**:

| Field | Value |
|---|---|
| URL | `https://jenkins.example.com/project/<job>` from step 2 |
| Secret token | The token generated in step 2 |
| Trigger | Push events (add merge request events if needed) |
| SSL verification | Keep it on when Jenkins uses a certificate GitLab trusts |

Save, then click **Test → Push events**. A new build in Jenkins means it works.

## Common errors

### Hook executed successfully but returned HTTP 403

A popular fix online is to switch off CSRF protection from the Script Console. **Do not do that**: it removes a safeguard for the whole of Jenkins. The GitLab plugin's `/project/` endpoint does not need a CSRF crumb anyway, so a 403 is almost always **authentication**:

1. **The secret token is missing or different**: regenerate it and paste the same value on both sides.
2. **Enable authentication for '/project' end-point** (under **Manage Jenkins → System → GitLab**) is on, but the request carries no token. Keep it on and make sure the token is set.
3. Job permissions stop anonymous requests from starting a build: check the authorization strategy, or trigger with the token.

### Invalid url given / Requests to the local network are not allowed

Self-managed GitLab **blocks webhooks to internal addresses** by default. An administrator can open **Admin Area → Settings → Network → Outbound requests** and either:

- tick **Allow requests to the local network from webhooks and integrations**, or
- better, add only the Jenkins address to **Local IP addresses and domain names that hooks and integrations can access**.

### The webhook fires but runs an old Jenkinsfile

Check that **Branches to build** matches the branch you pushed, and that the Script Path has the right case.

## Summary

Keep the pipeline in a `Jenkinsfile` next to the code and authenticate the webhook with a secret token. When you see a 403, check the token; do not turn off CSRF.
