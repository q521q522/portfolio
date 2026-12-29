---
title: Jenkins 離線環境的 Plugin 管理：手動上傳與整包同步
description: 離線的 Jenkins 無法直接從更新中心安裝 Plugin。少量時手動上傳 .hpi，大量或要一起升級時，用同版本的 Jenkins 在外面下載好再整包搬進去。
date: 2026-12-29
series: automation
order: 3
tags: [Jenkins, Plugin, Offline, Podman]
---

Jenkins 的功能幾乎都靠 Plugin，而 Plugin 之間又有層層依賴。在連不到更新中心的環境，有兩種做法：

| 做法 | 適合情境 |
|---|---|
| 手動上傳 `.hpi` | 只裝一兩個、依賴很少的 Plugin |
| 用同版本 Jenkins 下載後整包同步 | 要裝很多、或一次升級全部 Plugin |

## 做法一：手動下載、上傳

1. 到 `https://updates.jenkins.io/download/plugins/<plugin-name>/` 選版本，下載 `.hpi`。
2. 進 **Manage Jenkins → Plugins → Advanced settings → Deploy Plugin**，上傳檔案。
3. 重新啟動 Jenkins。

缺點是**依賴要自己一個一個補**：Plugin 頁面會列出 Dependencies，每個都要先下載、先上傳，版本也要和 Jenkins 核心相容。超過三四個就很容易漏。

## 做法二：在外面裝一台「一模一樣」的 Jenkins

概念：在可連外的主機用容器跑一個**和離線環境同版本**的 Jenkins，讓它從更新中心把 Plugin 和依賴一次裝好，再把整個 `plugins` 目錄搬進去。

### 1. 確認離線環境的版本與 Plugin 清單

Jenkins 版本在畫面右下角。Plugin 清單可在 **Manage Jenkins → Script Console** 匯出：

```groovy
Jenkins.instance.pluginManager.plugins
  .sort { it.shortName }
  .each { println "${it.shortName}:${it.version}" }
```

### 2. 在可連外的主機啟動同版本 Jenkins

```bash
podman run -d --name jenkins-mirror -p 8080:8080 \
  -v jenkins_mirror:/var/jenkins_home \
  docker.io/jenkins/jenkins:<same-version>-lts
podman logs jenkins-mirror   # 取得初始管理員密碼
```

登入後安裝或更新需要的 Plugin。也可以用映像內建的 `jenkins-plugin-cli` 依清單安裝：

```bash
podman exec jenkins-mirror jenkins-plugin-cli --plugin-file /var/jenkins_home/plugins.txt
```

### 3. 打包 plugins 目錄

```bash
podman exec jenkins-mirror tar czf /tmp/plugins.tgz -C /var/jenkins_home plugins
podman cp jenkins-mirror:/tmp/plugins.tgz .
```

### 4. 在離線主機替換

```bash
sudo systemctl stop jenkins
sudo mv /var/lib/jenkins/plugins /var/lib/jenkins/plugins.bak-$(date +%F)
sudo tar xzf plugins.tgz -C /var/lib/jenkins
sudo chown -R jenkins:jenkins /var/lib/jenkins/plugins
sudo systemctl start jenkins
```

啟動後到 **Manage Jenkins → Plugins → Installed** 確認沒有紅色的錯誤，並跑一次常用的 Pipeline。

## 注意事項

- **核心版本一定要一致**。新版 Plugin 常會要求較新的 Jenkins 核心，在外面用較新的 Jenkins 下載，搬進去就可能載入失敗。
- 替換前保留 `plugins.bak`，有問題直接換回來。
- 用完的 mirror 容器記得刪掉：`podman rm -f jenkins-mirror && podman volume rm jenkins_mirror`。
