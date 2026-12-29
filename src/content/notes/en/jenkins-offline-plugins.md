---
title: "Managing Jenkins Plugins Offline: Manual Uploads and Full Syncs"
description: An offline Jenkins cannot install plugins from the update centre. Upload a few .hpi files by hand, or for many plugins and upgrades, download them with an identical Jenkins outside and move the whole folder in.
date: 2026-12-29
series: automation
order: 3
tags: [Jenkins, Plugin, Offline, Podman]
---

Almost everything in Jenkins is a plugin, and plugins depend on other plugins. Without access to the update centre there are two ways in:

| Approach | When it fits |
|---|---|
| Upload `.hpi` files by hand | One or two plugins with few dependencies |
| Download with an identical Jenkins, then sync | Many plugins, or upgrading them all at once |

## Option 1: download and upload by hand

1. Go to `https://updates.jenkins.io/download/plugins/<plugin-name>/`, pick a version and download the `.hpi`.
2. Open **Manage Jenkins → Plugins → Advanced settings → Deploy Plugin** and upload the file.
3. Restart Jenkins.

The catch is that **you resolve dependencies yourself**. The plugin page lists them, and each one has to be downloaded and uploaded first, in a version that suits your Jenkins core. Beyond three or four plugins, something gets missed.

## Option 2: run an identical Jenkins outside

The idea: on a connected host, run a container with **the same Jenkins version** as the offline one, let it install the plugins and their dependencies from the update centre, then carry the whole `plugins` folder in.

### 1. Record the offline version and plugin list

The Jenkins version is in the bottom-right corner. Export the plugin list from **Manage Jenkins → Script Console**:

```groovy
Jenkins.instance.pluginManager.plugins
  .sort { it.shortName }
  .each { println "${it.shortName}:${it.version}" }
```

### 2. Start the same version on a connected host

```bash
podman run -d --name jenkins-mirror -p 8080:8080 \
  -v jenkins_mirror:/var/jenkins_home \
  docker.io/jenkins/jenkins:<same-version>-lts
podman logs jenkins-mirror   # initial admin password
```

Sign in and install or update the plugins you need. The image also ships `jenkins-plugin-cli`, which installs from a list:

```bash
podman exec jenkins-mirror jenkins-plugin-cli --plugin-file /var/jenkins_home/plugins.txt
```

### 3. Pack the plugins folder

```bash
podman exec jenkins-mirror tar czf /tmp/plugins.tgz -C /var/jenkins_home plugins
podman cp jenkins-mirror:/tmp/plugins.tgz .
```

### 4. Swap it in on the offline host

```bash
sudo systemctl stop jenkins
sudo mv /var/lib/jenkins/plugins /var/lib/jenkins/plugins.bak-$(date +%F)
sudo tar xzf plugins.tgz -C /var/lib/jenkins
sudo chown -R jenkins:jenkins /var/lib/jenkins/plugins
sudo systemctl start jenkins
```

After start-up, check **Manage Jenkins → Plugins → Installed** for red errors and run a pipeline you use often.

## Notes

- **The core versions must match.** Newer plugins often need a newer core, so plugins fetched by a newer Jenkins may fail to load.
- Keep `plugins.bak` so you can switch back straight away.
- Remove the mirror afterwards: `podman rm -f jenkins-mirror && podman volume rm jenkins_mirror`.
