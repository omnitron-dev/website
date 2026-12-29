---
sidebar_position: 4
id: "ko/deployment/paas"
slug: "/ko/docs/deployment/paas"
title: "PaaS 배포 (Fly.io / Railway / Render)"
description: "빠른 프로덕션 출시를 위한 권장 PaaS 배포 가이드입니다."
locale: "ko"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS 배포 {#paas}

운영 제어권보다 빠른 배포 속도가 중요할 때 적합합니다.
아래에서 널리 사용되는 세 가지 옵션을 다룹니다. 모두 동일한 구성 방식을 따릅니다.

1. Dockerfile을 푸시합니다.
2. 환경 변수 및 시크릿을 구성합니다.
3. 동일한 공급자에서 관리형 Postgres와 Redis를 프로비저닝합니다.
4. 완료되었습니다.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, bound to loopback by default.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly는 연결된 리소스에서 `DATABASE_URL` 및 `REDIS_URL` 환경 변수를 자동으로 주입합니다. 영구 볼륨은 배포 간에도 `~/.omnitron/` 디렉터리를 보존합니다.

멀티 리전 구성의 경우:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

각 리전의 머신은 로컬 Postgres/Redis를 참조합니다(Fly가 복제를 처리합니다). Omnitron 클러스터 모드를 사용하려면 PostgreSQL을 권한 기준으로 삼는 코디네이션을 구성하십시오(`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` 및 쓰기 가능한 프라이머리를 가리키는 `OMNITRON_CLUSTER_DATABASE_URL` 설정 — 기존 `cluster.peers` 투표 방식은 지원되지 않습니다. 자세한 내용은 [클러스터](../omnitron/cluster.md)를 참고하십시오).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway는 게시된 포트를 프로브하므로 `healthcheckPath`는 앱의 HTTP 트랜스포트 경로를 가리켜야 합니다. 즉, `/healthz`가 아니라 **`/health`**(JSON `{"status":"online"}`)입니다. `/healthz` 경로는 데몬의 별도 메트릭 포트(`9803`)에만 존재합니다.

워크플로:

1. 저장소를 GitHub에 푸시합니다.
2. `railway up`을 실행하거나 대시보드에서 연결합니다.
3. Railway 템플릿에서 Postgres와 Redis를 추가합니다(각각 원클릭).
4. 대시보드에서 `JWT_SECRET`을 설정합니다.
5. Railway가 Dockerfile을 자동으로 감지하여 배포합니다.

환경 변수(자동 주입됨):

- `DATABASE_URL` — 연결된 Postgres에서 제공됩니다.
- `REDIS_URL` — 연결된 Redis에서 제공됩니다.
- `PORT` — Railway가 할당합니다. Omnitron은 `PORT`를 읽지 않으며, 각 프로세스는 `transports.http.port`에 명시적인 포트(예: `3001`)를 선언합니다. 게시된 포트를 해당 포트에 고정하거나, 직접 설정한 환경 변수를 통해 프로세스 설정에 포트를 템플릿으로 주입하십시오.

영구 볼륨(Omnitron 상태)을 사용하려면 대시보드에서 Volume을 추가하여 `/var/lib/omnitron`에 마운트하고, 데몬이 해당 볼륨에 직접 상태를 기록하도록 `OMNITRON_HOME`을 동일한 경로로 설정하십시오.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

나머지는 Render가 처리합니다. `generateValue: true`는 첫 배포 시 JWT 시크릿을 자동으로 생성합니다.

## PaaS 공통 패턴 {#common-patterns-across-paas}

### 부팅 명령어 {#boot-command}

항상 다음과 같이 실행합니다.

```bash
pnpm omnitron up --foreground
```

`--foreground` 옵션은 PaaS 슈퍼바이저가 실행 중인 프로세스를 인식할 수 있도록 Node 프로세스를 연결된 상태로 유지하며, 시그널 처리는 데몬이 담당합니다.

### 헬스 체크 경로 {#health-check-path}

**게시된 앱 포트**에 대한 확인에는 `/health`를 사용하십시오. Titan HTTP 트랜스포트는 해당 경로에서 `200` `{"status":"online"}`을 반환합니다. Prometheus 스타일의 `/healthz`(단순 `200 ok`)는 **데몬의 메트릭 포트**(`9803`)에만 존재하므로, 사용 중인 PaaS에서 포트 지정 체크(예: Fly의 `[checks]`)를 지원하는 경우 해당 포트를 대상으로 지정하십시오. `/readyz`나 HTTP readiness 경로는 기본적으로 제공되지 않습니다. `customRoutes`를 통해 이를 추가하는 방법은 [Kubernetes 안내](./kubernetes.md#per-app-deployment)를 참고하십시오.

### 영구 볼륨 {#persistent-volume}

예를 들어 `/var/lib/omnitron` 경로에 볼륨을 마운트하고 `OMNITRON_HOME`을 동일한 경로로 설정하면, 로그인 `HOME`을 재용도화하지 않고도 데몬의 상태(PID, SQLite 상태, 시크릿 저장소)를 유지할 수 있습니다. 이 설정이 없으면 배포할 때마다 새 데몬으로 시작됩니다. 스테이트리스 워크로드에는 문제가 없지만, 재시작 시 가동 시간 기록과 시크릿이 유실됩니다.

### 시크릿 {#secrets}

항상 PaaS의 시크릿 관리자를 통해 관리하십시오. `omnitron.config.ts`나 `config/default.json`에는 절대 저장하지 마십시오.

### 데이터베이스 마이그레이션 {#database-migrations}

대부분의 PaaS는 "pre-deploy" 또는 "release" 명령어를 지원합니다.

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

데몬 없이 컨테이너화된 릴리스 명령을 실행하려면 독립 실행형 `omnitron migrate up --config <file>`을 사용하십시오. 새 이미지가 트래픽을 받기 전에 배포당 한 번 실행됩니다.

### 스케일링 {#scaling}

| PaaS | 방법 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | 대시보드 슬라이더(replicas) |
| Render | 요금제 기반; 유료 요금제에서 오토스케일링 지원 |

PaaS 스케일링은 **수평 확장**(더 많은 파드/인스턴스)입니다. Omnitron 수준의 스케일링(파드 내 워커 풀)은 `defineSystem`에서 **프로세스별로** 구성합니다. 프로세스에 `instances`를 설정하고 `scaling` 블록(`{ strategy, maxInstances, targetCPU, ... }`)을 지정하십시오. 앱 수준의 `scaling` 블록은 존재하지 않습니다.

### 로그 {#logs}

각 PaaS는 컨테이너의 stdout을 수집합니다. 프로덕션 환경에서는 다음과 같이 운영하십시오.

- **Fly** — `fly logs`로 실시간 로그를 확인하고 Datadog/Logtail로 전송합니다.
- **Railway** — 대시보드에서 실시간 로그를 확인하고 웹훅을 통해 외부 로그 수집기로 전송합니다.
- **Render** — 대시보드에서 실시간 로그를 확인하고 S3/SIEM으로 로그 스트림을 전송합니다.

프로덕션에서는 `logging.level`을 `'info'`로 설정하고, `'debug'`는 시간 제한이 있는 원인 조사 시에만 사용하십시오.

## 단일 PaaS 서비스에서의 멀티 앱 운영 {#multi-app-on-one-paas-service}

단일 Omnitron 데몬이 하나의 컨테이너 내에서 여러 Titan 앱을 감독할 수 있습니다. `omnitron.config.ts`에서 다음과 같이 구성하십시오.

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

그런 다음 PaaS의 멀티 포트 설정(Fly)이나 여러 서비스 구성(Railway)을 통해 각 앱의 포트를 노출하십시오.

단일 컨테이너 배포는 비용이 저렴하지만 격리성이 떨어지며, 모든 앱이 컨테이너의 리소스를 공유하게 됩니다.

## PaaS의 한계 {#paas-limitations}

- **파일시스템 휘발성** — 명시적인 볼륨을 연결하지 않으면 배포할 때마다 `~/.omnitron/`이 초기화됩니다. 프로덕션 환경에서는 볼륨이 필수입니다.
- **PostgreSQL 호스팅** — 각 PaaS의 관리형 Postgres는 초당 수백 건의 요청 처리에는 적합합니다. TB 단위의 데이터 규모에서는 AWS RDS 또는 GCP Cloud SQL로 이전하십시오.
- **컴퓨팅 제한** — PaaS 요금제 계층에는 CPU / RAM 상한이 있습니다. 무거운 워크로드는 이 한도를 초과할 수 있습니다.
- **클러스터 모드** — Omnitron의 클러스터 및 플릿 패턴은 알려진 주소를 가진 장수명 데몬을 전제로 합니다. PaaS는 종종 컨테이너를 다른 호스트로 재스케줄링합니다. 대신 관리형 Postgres / Redis와 함께 리전별 단일 노드 데몬을 사용하십시오.

더 세밀한 제어가 필요하다면 [Kubernetes](./kubernetes.md) 또는 [VM 기반 Docker Compose](./docker.md)를 참고하십시오.

## 개략적인 비용 규모 {#cost-rough-order}

소규모 프로덕션 구성 기준 월간 개략 비용입니다.

| PaaS | 컴퓨팅 + DB + Redis | 합계 |
| ---- | ---------------------- | ----- |
| Fly | 공유 CPU, 2 GB + 소형 DB + 소형 Redis | $30–60 |
| Railway | 스타터 티어 + DB + Redis | $20–50 |
| Render | 스탠다드 요금제 + DB + Redis | $50–100 |

수치는 트래픽에 따라 크게 달라집니다. PaaS는 월 $0–$300 구간에서 강점을 보이며, 이를 초과하면 비용 측면에서 Kubernetes가 경쟁력을 갖추게 됩니다.

## 참고 문서 {#see-also}

- [Docker Compose](./docker.md) — 단일 호스트 대안
- [Kubernetes](./kubernetes.md) — PaaS 규모를 넘어설 때의 선택지
- [베어 메탈](./bare-metal.md) — 자체 서버 운영 옵션
- [설정](./../omnitron/configuration.md)
