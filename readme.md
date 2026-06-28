# HNG DevOps Stage 2 Journal

## Blue/Green Deployment with Docker Compose and Nginx

**Author:** David Eti
**Project:** HNG DevOps Stage 2
**Date:** June 2026

---

# Objective

The objective of Stage 2 was to build a Blue/Green deployment architecture capable of serving application traffic through an Nginx reverse proxy while providing automatic request-level failover when the primary application becomes unavailable.

Unlike Stage 1, where deployment replaced a running container, Stage 2 focuses on maintaining application availability by running two application pools simultaneously.

---

# Architecture

```
                    Client
                       │
                       ▼
                  Nginx Reverse Proxy
                       │
          ┌────────────┴────────────┐
          ▼                         ▼
   Blue Application          Green Application
      (Primary)                 (Backup)
```

Three containers were deployed using Docker Compose:

* Blue Application
* Green Application
* Nginx Reverse Proxy

All containers communicate through a shared Docker bridge network.

---

# Technologies Used

* Docker
* Docker Compose
* Node.js
* Express
* Nginx
* Alpine Linux
* envsubst
* Bash

---

# Project Structure

```
green_blue_deployment/

├── app/
│   ├── app.js
│   ├── Dockerfile
│   ├── package.json
│   └── package-lock.json
│
├── nginx/
│   ├── nginx.conf.template
│   └── entrypoint.sh
│
├── docker-compose.yml
└── README.md
```

---

# Implementation

## Step 1 — Build the Application

A simple Express application was created to simulate two independent application pools.

Endpoints implemented:

```
GET    /
GET    /version
GET    /healthz

POST   /chaos/start
POST   /chaos/stop
```

---

## Step 2 — Response Headers

Every response includes

```
X-App-Pool
X-Release-Id
```

These headers allow verification of which backend actually served a request after passing through Nginx.

---

## Step 3 — Chaos Engineering

Two failure modes were implemented.

### Error Mode

```
POST /chaos/start?mode=error
```

Application immediately returns

```
HTTP 500
```

---

### Timeout Mode

```
POST /chaos/start?mode=timeout
```

Application intentionally sleeps for 15 seconds before responding.

This simulates a backend that is alive but responding too slowly.

---

## Step 4 — Docker Image

A single Docker image was created.

Blue and Green use exactly the same image but receive different environment variables.

Example

Blue

```
APP_POOL=blue
RELEASE_ID=release-001
VERSION=1.0.0
```

Green

```
APP_POOL=green
RELEASE_ID=release-002
VERSION=2.0.0
```

This follows the Blue/Green deployment principle where identical applications are configured differently at runtime.

---

## Step 5 — Docker Compose

Docker Compose orchestrates

* Blue container
* Green container
* Nginx container

Features

* Shared Docker bridge network
* Automatic restart
* Environment variables
* Reverse proxy
* Volume mounts

---

## Step 6 — Nginx Template

Instead of writing a fixed nginx.conf, a template was created.

```
server ${ACTIVE_POOL}:3000;

server ${BACKUP_POOL}:3000 backup;
```

The template is converted into a real nginx.conf during container startup.

---

## Step 7 — Entrypoint Script

An entrypoint script performs the following tasks.

1. Validate environment variables

```
ACTIVE_POOL

BACKUP_POOL
```

2. Generate nginx.conf

```
envsubst
```

3. Display generated configuration

4. Start Nginx

```
exec nginx -g "daemon off;"
```

---

# Final Startup Flow

```
Docker Compose

        │

        ▼

Nginx Container

        │

        ▼

entrypoint.sh

        │

        ▼

envsubst

        │

        ▼

Generate nginx.conf

        │

        ▼

Start Nginx
```

---

# Nginx Configuration

The upstream configuration uses one primary server and one backup server.

```
Blue (Primary)

Green (Backup)
```

Retry configuration

```
proxy_next_upstream
proxy_next_upstream_tries

proxy_connect_timeout
proxy_read_timeout
proxy_send_timeout
```

This allows automatic retry when

* HTTP 500
* HTTP 502
* HTTP 503
* HTTP 504
* Connection Error
* Timeout

---

# Commands Used

## Build application image

```bash
docker build -t hng-stage2 ./app
```

---

## Start environment

```bash
docker compose up --build
```

---

## Verify running containers

```bash
docker compose ps
```

---

## Inspect generated nginx.conf

```bash
docker exec nginx cat /etc/nginx/nginx.conf
```

---

## Test version endpoint

```bash
curl localhost:8080/version
```

---

## Show response headers

```bash
curl -i localhost:8080/version
```

---

## Enable HTTP 500 failure

```bash
curl -X POST "http://localhost:8080/chaos/start?mode=error"
```

---

## Enable Timeout failure

```bash
curl -X POST "http://localhost:8080/chaos/start?mode=timeout"
```

---

## Disable chaos

```bash
curl -X POST http://localhost:8080/chaos/stop
```

---

## Measure timeout

```bash
time curl -i localhost:8080/healthz
```

---

# Validation Results

## Test 1 — Normal Routing

Expected

```
Blue serves requests.
```

Result

✅ Passed

---

## Test 2 — Header Forwarding

Expected

```
X-App-Pool
X-Release-Id
```

remain visible after passing through Nginx.

Result

✅ Passed

---

## Test 3 — HTTP 500 Failover

Procedure

```
Enable chaos mode (error)

Request /healthz
```

Result

```
Blue returned HTTP 500

↓

Nginx retried Green

↓

Client received HTTP 200
```

Verified by

```
X-App-Pool: green
```

Result

✅ Passed

---

## Test 4 — Timeout Failover

Procedure

```
Enable timeout mode

Request /healthz
```

Result

Blue delayed for 15 seconds.

Nginx timed out after approximately 5 seconds.

Request automatically retried Green.

Client received

```
HTTP 200
```

Verified by

```
X-App-Pool: green
```

Measured execution time

```
5 seconds
```

Result

✅ Passed

---

# Issues Encountered

## 1. Understanding Docker Networks

Initially believed each container required exposed ports.

Learned that containers on the same Docker network communicate using Docker DNS.

Example

```
http://blue:3000

http://green:3000
```

---

## 2. Static Nginx Configuration

Originally used a fixed nginx.conf.

This required manual editing whenever the active deployment changed.

Solution

Use

```
nginx.conf.template
```

combined with

```
envsubst
```

---

## 3. Missing Timeout Configuration

Initial timeout testing failed.

Observed

```
15 second response

X-App-Pool: blue
```

Root cause

Nginx waited longer than the application's artificial delay.

Solution

Added

```
proxy_connect_timeout
proxy_read_timeout
proxy_send_timeout
```

After configuration

```
5 second response

X-App-Pool: green
```

Automatic failover confirmed.

---

## 4. Understanding Backup Servers

Initially assumed Nginx permanently switched traffic to Green.

Learned that

```
proxy_next_upstream
```

performs failover only for the current request.

Permanent traffic switching requires external orchestration such as Kubernetes, ECS, or a monitoring service that updates the routing configuration.

---

## 5. ENTRYPOINT vs CMD

Learned that

```
entrypoint.sh
```

prepares the runtime environment while

```
exec nginx -g "daemon off;"
```

replaces the shell process, making Nginx PID 1 inside the container.

---

# Lessons Learned

* Docker Compose simplifies multi-container orchestration.
* Docker networks provide automatic service discovery using container names.
* A reverse proxy does not replace an orchestrator.
* Configuration templates are preferable to maintaining multiple configuration files.
* Environment variables allow identical images to behave differently.
* HTTP 500 failures and timeout failures require different handling.
* Nginx retry behaviour depends on timeout configuration.
* Response headers are useful for tracing requests through distributed systems.
* Chaos engineering is an effective way to validate high-availability behaviour.

---

# Final Outcome

Successfully implemented a Blue/Green deployment architecture with:

* Docker Compose orchestration
* Shared Docker networking
* Runtime configuration templating
* Automatic Nginx failover
* HTTP 500 recovery
* Timeout recovery
* Health endpoint validation
* Response header forwarding
* Chaos engineering testing

The environment demonstrates request-level high availability and forms the foundation for more advanced deployment automation in later stages.

---

# Next Stage

The next stage will extend this foundation by introducing deployment orchestration and monitoring, enabling automatic traffic switching, recovery, and zero-downtime application updates.
