---
title: Docker 與 Docker Compose 指令速查
description: 依映像檔、容器、網路、Volume 與 Compose 分類，整理日常最常用的指令、使用時機與範例。
date: 2026-12-28
series: container
order: 1
tags: [Docker, Docker Compose, Cheat Sheet]
---

把常用指令依用途分類，每一行都附上使用時機與範例，忘記的時候直接查。

## 映像檔（Image）

| 指令 | 使用時機 | 範例 |
|---|---|---|
| `docker build -t <name>:<tag> .` | 用 Dockerfile 建立映像檔 | `docker build -t myapp:1.0 .` |
| `docker images` | 查看本機有哪些映像檔 | `docker images` |
| `docker pull <image>` | 下載映像檔 | `docker pull nginx` |
| `docker rmi <image>` | 刪除不再使用的映像檔 | `docker rmi myapp:1.0` |
| `docker inspect <image>` | 查看 metadata 與層級結構 | `docker inspect nginx` |

## 容器（Container）

| 指令 | 使用時機 | 範例 |
|---|---|---|
| `docker run -d -p <主機>:<容器> --name <名稱> <image>` | 啟動服務 | `docker run -d -p 8080:80 --name web nginx` |
| `docker ps` / `docker ps -a` | 查看執行中／所有容器 | `docker ps -a` |
| `docker stop <名稱>` | 停止容器 | `docker stop web` |
| `docker rm <名稱>` | 刪除容器 | `docker rm web` |
| `docker exec -it <名稱> /bin/bash` | 進入容器除錯 | `docker exec -it web /bin/bash` |
| `docker logs -f <名稱>` | 追蹤容器輸出 | `docker logs -f web` |
| `docker inspect <名稱>` | 查看環境變數、IP、掛載 | `docker inspect web` |

## 網路（Network）

| 指令 | 使用時機 | 範例 |
|---|---|---|
| `docker network ls` | 列出所有網路 | `docker network ls` |
| `docker network inspect <網路>` | 查看 subnet、gateway 與已連線的容器 | `docker network inspect my_net` |
| `docker network create --subnet <cidr> <網路>` | 建立自訂網段的網路 | `docker network create --subnet <cidr> my_net` |
| `docker network connect <網路> <容器>` | 將容器加入網路 | `docker network connect my_net web` |
| `docker network disconnect <網路> <容器>` | 將容器移出網路 | `docker network disconnect my_net web` |
| `docker network rm <網路>` | 刪除網路 | `docker network rm my_net` |

> 建立網路時建議明確指定 `--subnet`，避免 Docker 自動分配到和既有網段衝突的網段，案例見〈重開機後連不到 Harbor〉。

## 資料卷（Volume）

| 指令 | 使用時機 | 範例 |
|---|---|---|
| `docker volume ls` | 列出所有 volume | `docker volume ls` |
| `docker volume create <名稱>` | 建立可重複使用的命名 volume | `docker volume create my_data` |
| `docker volume inspect <名稱>` | 查看掛載位置 | `docker volume inspect my_data` |
| `docker run -v <volume>:<容器路徑>` | 掛載 volume，資料持久化 | `docker run -v my_data:/app/data ubuntu` |
| `docker run -v $(pwd)/data:/app/data` | 掛載主機目錄（bind mount） | `docker run -v ~/project:/app ubuntu` |
| `docker volume rm <名稱>` | 刪除 volume | `docker volume rm my_data` |

## Docker Compose

| 指令 | 使用時機 |
|---|---|
| `docker compose up -d` | 背景啟動所有服務（最常用） |
| `docker compose down` | 停止並刪除容器與網路，**保留 volume** |
| `docker compose down -v` | 連 volume 一起刪除，資料會消失 |
| `docker compose restart [服務]` | 修改設定後重啟 |
| `docker compose ps` | 查看服務狀態 |
| `docker compose logs -f [服務]` | 持續追蹤日誌 |
| `docker compose exec <服務> bash` | 進入服務容器 |
| `docker compose run <服務> <命令>` | 建立臨時容器執行一次性命令 |
| `docker compose build --no-cache` | 不使用快取重新建構映像檔 |
| `docker compose config` | 驗證 YAML 語法與最終設定 |
| `docker compose -f <檔案> up -d` | 指定設定檔，例如區分 dev 與 prod |
| `docker compose --env-file <檔案> up -d` | 指定 .env 檔 |

> `docker compose`（v2，Docker 子指令）和 `docker-compose`（v1，獨立程式）用法幾乎相同。新環境建議使用 v2。
