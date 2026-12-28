---
title: Docker and Docker Compose Cheat Sheet
description: The commands I use every day, grouped by images, containers, networks, volumes and Compose — with when to use each and an example.
date: 2025-10-23
series: container
order: 1
tags: [Docker, Docker Compose, Cheat Sheet]
---

Everyday commands grouped by purpose, each with when to use it and an example.

## Images

| Command | When | Example |
|---|---|---|
| `docker build -t <name>:<tag> .` | Build an image from a Dockerfile | `docker build -t myapp:1.0 .` |
| `docker images` | List local images | `docker images` |
| `docker pull <image>` | Download an image | `docker pull nginx` |
| `docker rmi <image>` | Remove an unused image | `docker rmi myapp:1.0` |
| `docker inspect <image>` | Metadata and layers | `docker inspect nginx` |

## Containers

| Command | When | Example |
|---|---|---|
| `docker run -d -p <host>:<container> --name <name> <image>` | Start a service | `docker run -d -p 8080:80 --name web nginx` |
| `docker ps` / `docker ps -a` | Running / all containers | `docker ps -a` |
| `docker stop <name>` | Stop a container | `docker stop web` |
| `docker rm <name>` | Remove a container | `docker rm web` |
| `docker exec -it <name> /bin/bash` | Get a shell for debugging | `docker exec -it web /bin/bash` |
| `docker logs -f <name>` | Follow container output | `docker logs -f web` |
| `docker inspect <name>` | Env vars, IP, mounts | `docker inspect web` |

## Networks

| Command | When | Example |
|---|---|---|
| `docker network ls` | List networks | `docker network ls` |
| `docker network inspect <net>` | Subnet, gateway, attached containers | `docker network inspect my_net` |
| `docker network create --subnet <cidr> <net>` | Create a network with an explicit subnet | `docker network create --subnet <cidr> my_net` |
| `docker network connect <net> <container>` | Attach a container | `docker network connect my_net web` |
| `docker network disconnect <net> <container>` | Detach a container | `docker network disconnect my_net web` |
| `docker network rm <net>` | Remove a network | `docker network rm my_net` |

> Always pass `--subnet` when creating networks so Docker never auto-assigns a range that collides with your corporate network — see *Can't Reach Harbor After a Reboot*.

## Volumes

| Command | When | Example |
|---|---|---|
| `docker volume ls` | List volumes | `docker volume ls` |
| `docker volume create <name>` | Create a reusable named volume | `docker volume create my_data` |
| `docker volume inspect <name>` | See the mount point | `docker volume inspect my_data` |
| `docker run -v <volume>:<path>` | Persist data in a volume | `docker run -v my_data:/app/data ubuntu` |
| `docker run -v $(pwd)/data:/app/data` | Bind-mount a host directory | `docker run -v ~/project:/app ubuntu` |
| `docker volume rm <name>` | Remove a volume | `docker volume rm my_data` |

## Docker Compose

| Command | When |
|---|---|
| `docker compose up -d` | Start everything in the background (most used) |
| `docker compose down` | Stop and remove containers and networks, **keep volumes** |
| `docker compose down -v` | Also remove volumes — data is lost |
| `docker compose restart [service]` | Restart after a config change |
| `docker compose ps` | Service status |
| `docker compose logs -f [service]` | Follow logs |
| `docker compose exec <service> bash` | Shell into a service |
| `docker compose run <service> <cmd>` | One-off command in a temporary container |
| `docker compose build --no-cache` | Rebuild images without cache |
| `docker compose config` | Validate YAML and show the final config |
| `docker compose -f <file> up -d` | Use a specific file, e.g. dev vs prod |
| `docker compose --env-file <file> up -d` | Use a specific .env file |

> `docker compose` (v2, a Docker subcommand) and `docker-compose` (v1, a separate binary) are almost identical. Prefer v2 on new systems.
