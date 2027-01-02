---
sidebar_position: 4
id: "ko/deployment/paas"
slug: "/ko/docs/deployment/paas"
title: "PaaS 배포 (Fly.io / Railway / Render)"
description: "빠른 프로덕션 배포를 위한 권장 PaaS 배포 구성입니다."
locale: "ko"
canonicalId: "deployment/paas"
canonicalSha256: "256b0bace93c7371"
---

# PaaS {#paas}

운영 제어보다 배포 속도를 우선시할 때 적합합니다.
아래에서 널리 사용되는 세 가지 옵션을 다룹니다. 모두 동일한 구성 방식을 따릅니다.

1. Dockerfile을 푸시합니다.
2. 환경 변수와 시크릿을 구성합니다.
3. 동일한 공급자로부터 관리형 Postgres와 Redis를 프로비저닝합니다.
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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.51.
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

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly는 연결된 리소스에서 `DATABASE_URL` 및 `REDIS_URL` 환경 변수를 자동으로 주입합니다. 영구 볼륨을 사용하면 배포 간에도 `~/.omnitron/` 디렉터리가 유지됩니다.

멀티 리전 구성의 경우:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

각 리전의 머신은 로컬 Postgres/Redis를 바라봅니다(Fly가 복제를 처리합니다). Omnitron 클러스터 모드를 사용하려면 PostgreSQL을 권한 있는 조정 저장소로 구성해야 합니다(`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` 및 쓰기 가능한 프라이머리를 가리키는 `OMNITRON_CLUSTER_DATABASE_URL` 설정 — 기존 `cluster.peers` 투표 방식은 지원되지 않습니다. 자세한 내용은 [클러스터](../omnitron/cluster.md)를 참고하세요).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway는 공개된 포트를 프로빙하므로 `healthcheckPath`는 앱의 HTTP 트랜스포트 경로를 가리켜야 합니다. 해당 경로는 `/healthz`가 아니라 **`/health`**(JSON `{"status":"online"}`)입니다. `/healthz` 경로는 데몬의 별도 메트릭 포트(`9803`)에만 존재합니다.

워크플로:

1. 저장소를 GitHub에 푸시합니다.
2. `railway up` 명령을 실행하거나 대시보드에서 연결합니다.
3. Railway 템플릿에서 Postgres와 Redis를 추가합니다(각각 클릭 한 번으로 생성).
4. 대시보드에서 `JWT_SECRET`과 `OMNITRON_DATABASE_URL`(연결된 Postgres 커넥션 스트링 사용)을 설정합니다.
5. Railway가 Dockerfile을 자동으로 감지하여 배포합니다.

환경 변수(자동 주입됨):

- `DATABASE_URL` — 연결된 Postgres에서 제공됩니다.
- `REDIS_URL` — 연결된 Redis에서 제공됩니다.
- `PORT` — Railway가 할당합니다. Omnitron은 `PORT`를 읽지 않으며, 각 프로세스가 자체 `transports.http.port`에 명시적 포트(예: `3001`)를 선언합니다. 공개 포트를 해당 포트에 고정하거나, 직접 설정한 환경 변수를 프로세스 설정의 포트에 템플릿으로 주입하세요.

영구 볼륨(Omnitron 상태 저장용)을 사용하려면 대시보드에서 Volume을 추가하고 `/var/lib/omnitron`에 마운트한 뒤, 데몬이 상태를 해당 볼륨에 직접 기록하도록 `OMNITRON_HOME`도 동일한 경로로 설정합니다.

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
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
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

나머지 과정은 Render가 처리합니다. `generateValue: true`는 최초 배포 시 JWT 시크릿을 자동으로 생성합니다.

## PaaS 공통 패턴 {#common-patterns-across-paas}

### 부팅 명령어 {#boot-command}

항상 다음 명령어를 사용하세요:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground`는 Node 프로세스를 포그라운드에 유지하여 PaaS 슈퍼바이저가 실행 중인 프로세스를 감지하고 데몬이 시그널 처리를 담당할 수 있게 합니다. `--master`는 초기화된 새 `OMNITRON_HOME` 볼륨에서 비대화형(non-TTY) 최초 실행 시 종료되는 것을 방지합니다. `--no-infra`는 (`OMNITRON_DATABASE_URL`로 전달되는) 관리형 Postgres와 Redis가 연결되어 있을 때 로컬 Docker 프로비저닝을 건너뜁니다.

### 헬스 체크 경로 {#health-check-path}

**공개된 앱 포트**를 대상으로 검사할 때는 `/health`를 사용하세요. Titan HTTP 트랜스포트가 이 경로에서 `200` `{"status":"online"}` 응답을 반환합니다. Prometheus 스타일의 `/healthz`(일반 텍스트 `200 ok`)는 **데몬의 메트릭 포트**(`9803`)에만 존재하며, 이 포트는 `v0.4.51`에서 루프백(`127.0.0.1`)으로 하드코딩되어 있어 외부 PaaS 포트 검사로는 접근할 수 없습니다. 따라서 항상 앱의 `/health` 경로를 대상으로 지정하세요. `/readyz`나 별도의 HTTP 레디니스(readiness) 경로는 기본 제공되지 않으며, `customRoutes`를 통해 추가하는 방법은 [Kubernetes 안내](./kubernetes.md#per-app-deployment)를 참고하세요.

### 영구 볼륨 {#persistent-volume}

예를 들어 `/var/lib/omnitron`에 볼륨을 마운트하고 `OMNITRON_HOME`을 동일한 경로로 설정하면 로그인 `HOME` 디렉터리를 재사용하지 않고도 데몬 상태(PID, SQLite 상태, 시크릿 저장소)를 유지할 수 있습니다. 이 설정이 없으면 배포할 때마다 데몬이 새로 초기화됩니다. 스테이트리스(stateless) 워크로드에는 문제가 없지만, 재시작 시 가동 시간 이력과 시크릿이 유실됩니다.

### 시크릿 {#secrets}

항상 PaaS 시크릿 매니저를 통해 관리하세요. `omnitron.config.ts`나 `config/default.json`에는 절대 저장하지 마세요.

### 데이터베이스 마이그레이션 {#database-migrations}

대부분의 PaaS는 "pre-deploy" 또는 "release" 명령 실행을 지원합니다:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

데몬 없이 컨테이너화된 릴리스 명령을 실행하려면 독립형 `omnitron migrate up --config <file>`을 사용하세요. 새 이미지가 트래픽을 받기 전에 배포당 한 번 실행됩니다.

### 스케일링 {#scaling}

| PaaS | 방법 |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | 대시보드 슬라이더(replicas) |
| Render | 요금제 기반(유료 요금제에서 오토스케일링 지원) |

PaaS 스케일링은 **수평 확장**(파드 수 증가)입니다. Omnitron 수준의 스케일링(파드 내부의 워커 풀)은 `defineSystem`에서 **프로세스별로** 구성합니다. 프로세스에 `instances`를 설정하고 `scaling` 블록(`{ strategy, maxInstances, targetCPU, ... }`)을 지정하세요. 앱 수준의 `scaling` 블록은 존재하지 않습니다.

### 로그 {#logs}

각 PaaS는 컨테이너의 표준 출력(stdout)을 수집합니다. 프로덕션 환경에서는 다음과 같이 활용하세요:

- **Fly** — 실시간 조회는 `fly logs`를 사용하고, Datadog/Logtail로 전송합니다.
- **Railway** — 대시보드에서 실시간 조회를 제공하고, 웹훅을 통해 외부 로그 수집기로 전송합니다.
- **Render** — 대시보드에서 실시간 조회를 제공하고, S3/SIEM으로 로그 스트리밍을 지원합니다.

프로덕션에서는 `logging.level`을 `'info'`로 설정하고, `'debug'`는 기간을 정해 조사할 때만 사용하세요.

## 단일 PaaS 서비스에서 다중 앱 실행 {#multi-app-on-one-paas-service}

단일 Omnitron 데몬이 하나의 컨테이너 안에서 여러 Titan 앱을 관리할 수 있습니다. `omnitron.config.ts`에서 다음과 같이 구성하세요:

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

그런 다음 PaaS 다중 포트 설정(Fly)이나 다중 서비스(Railway)를 통해 각 앱의 포트를 노출합니다.

단일 컨테이너 배포는 비용이 저렴하지만 격리성이 떨어지며, 모든 앱이 컨테이너의 리소스를 공유합니다.

## PaaS의 한계 {#paas-limitations}

- **파일시스템 휘발성** — 명시적 볼륨이 없으면 배포할 때마다 `~/.omnitron/`이 초기화됩니다. 프로덕션 환경에서는 볼륨이 필수입니다.
- **PostgreSQL 호스팅** — 각 PaaS의 관리형 Postgres는 초당 수백 건의 요청 처리에는 적합합니다. 테라바이트(TB) 규모 데이터에는 AWS RDS나 GCP Cloud SQL로 이전하세요.
- **컴퓨팅 제한** — PaaS 요금제별로 CPU/RAM 상한이 정해져 있습니다. 무거운 워크로드는 이러한 한계를 초과할 수 있습니다.
- **클러스터 모드** — Omnitron의 클러스터 및 플릿(fleet) 패턴은 알려진 주소를 가진 장기 실행 데몬을 전제로 합니다. PaaS는 컨테이너를 다른 호스트에 재스케줄링하는 경우가 많으므로, 대신 관리형 Postgres/Redis와 함께 리전별 단일 노드 데몬을 사용하세요.

더 세밀한 제어가 필요하다면 [Kubernetes](./kubernetes.md) 또는 [VM의 Docker Compose](./docker.md) 문서를 참고하세요.

## 대략적인 비용 규모 {#cost-rough-order}

소규모 프로덕션 구성의 월간 대략적인 비용은 다음과 같습니다:

| PaaS | 컴퓨팅 + DB + Redis | 합계 |
| ---- | ---------------------- | ----- |
| Fly | 공유 CPU, 2 GB + 소형 DB + 소형 Redis | $30–60 |
| Railway | Starter 티어 + DB + Redis | $20–50 |
| Render | Standard 플랜 + DB + Redis | $50–100 |

실제 비용은 트래픽에 따라 크게 달라집니다. 월 $0–$300 구간에서는 PaaS가 유리하며, 그 이상에서는 비용 측면에서 Kubernetes의 경쟁력이 높아집니다.

## 관련 문서 {#see-also}

- [Docker Compose](./docker.md) — 단일 호스트 대안
- [Kubernetes](./kubernetes.md) — PaaS 규모를 넘어설 때
- [베어 메탈](./bare-metal.md) — 자체 서버 운영 옵션
- [설정](./../omnitron/configuration.md)
