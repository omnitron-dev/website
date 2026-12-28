---
sidebar_position: 4
id: "ko/deployment/paas"
slug: "/ko/docs/deployment/paas"
title: "PaaS 배포 (Fly.io / Railway / Render)"
description: "빠른 프로덕션 배포를 위한 표준화된 PaaS 배포 가이드입니다."
locale: "ko"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS 배포 {#paas}

운영 제어권보다 빠른 배포 속도가 필요할 때 적합합니다.
아래에서는 대표적인 세 가지 옵션을 다룹니다. 모두 동일한 흐름을 따릅니다:

1. Dockerfile을 푸시합니다.
2. 환경 변수와 시크릿을 설정합니다.
3. 동일한 공급자로부터 관리형 Postgres + Redis를 프로비저닝합니다.
4. 완료됩니다.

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

Fly는 연결된 리소스에서 `DATABASE_URL` 및 `REDIS_URL` 환경 변수를
자동으로 주입합니다. 영구 볼륨은 배포 간에도
`~/.omnitron/` 디렉터리를 보존합니다.

멀티 리전 구성의 경우:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

각 리전의 머신은 로컬 Postgres/Redis에 접근합니다(Fly가
이를 복제합니다). Omnitron 클러스터 모드를 사용하려면 `cluster.peers`를
Fly 내부 DNS 이름으로 설정합니다.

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

Railway는 공개된 포트를 프로브하므로 `healthcheckPath`는
앱의 HTTP 트랜스포트 라우트를 가리켜야 합니다. 즉 `/healthz`가 아니라
**`/health`**(JSON `{"status":"online"}`)여야 합니다. `/healthz` 라우트는
데몬의 별도 메트릭 포트(`9803`)에만 존재합니다.

워크플로우:

1. 저장소를 GitHub에 푸시합니다.
2. `railway up`을 실행하거나 대시보드를 통해 연결합니다.
3. Railway 템플릿에서 Postgres와 Redis를 추가합니다(각각 원클릭).
4. 대시보드에서 `JWT_SECRET`을 설정합니다.
5. Railway가 Dockerfile을 자동으로 감지하여 배포합니다.

환경 변수(자동 주입):

- `DATABASE_URL` — 연결된 Postgres에서 주입됩니다.
- `REDIS_URL` — 연결된 Redis에서 주입됩니다.
- `PORT` — Railway가 할당합니다. Omnitron은 `PORT`를 읽지 않으며, 각
  프로세스는 `transports.http.port`에 명시적인 포트를 선언합니다
  (예: `3001`). 공개 포트를 해당 포트에 고정하거나, 직접 설정한
  환경 변수에서 프로세스 설정으로 포트를 템플릿화하여 전달합니다.

영구 볼륨(Omnitron 상태 저장용)을 사용하려면 대시보드에서 Volume을 추가하여
`/var/lib/omnitron`에 마운트하고, `OMNITRON_HOME`을 동일한 경로로 설정하여
데몬이 해당 볼륨에 상태를 직접 기록하도록 합니다.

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

나머지는 Render가 처리합니다. `generateValue: true`는 첫 배포 시
JWT 시크릿을 자동으로 생성합니다.

## PaaS 전반의 공통 패턴 {#common-patterns-across-paas}

### 부팅 명령어 {#boot-command}

항상 다음 명령어를 사용합니다:

```bash
pnpm omnitron up --foreground
```

`--foreground` 옵션은 PaaS 슈퍼바이저가 실행 중인 프로세스를 인식할 수 있도록
Node를 포그라운드에 유지하며, 시그널 처리는 데몬이 담당합니다.

### 헬스 체크 경로 {#health-check-path}

**공개된 앱 포트**를 대상으로 체크할 때는 `/health`를 사용합니다.
Titan HTTP 트랜스포트는 이 경로에서 `200` `{"status":"online"}`을 반환합니다.
Prometheus 스타일의 `/healthz`(일반 텍스트 `200 ok`)는 **데몬의 메트릭 포트**(`9803`)에만
존재하므로, 사용 중인 PaaS가 포트 지정 체크(Fly `[checks]`)를 지원한다면 해당 포트를 대상으로 지정합니다.
`/readyz`나 HTTP readiness 라우트는 기본으로 제공되지 않습니다.
`customRoutes`를 통해 추가하는 방법은 [k8s 참고 문서](./kubernetes.md#per-app-deployment)를 참조합니다.

### 영구 볼륨 {#persistent-volume}

볼륨을 예를 들어 `/var/lib/omnitron`에 마운트하고 `OMNITRON_HOME`을 동일한 경로로
설정하면 로그인 `HOME`을 재활용하지 않고도 데몬의 상태(PID, SQLite 상태,
시크릿 저장소)가 영구적으로 유지됩니다. 볼륨이 없으면 매 배포마다 새로운 데몬이 시작됩니다.
무상태(stateless) 워크로드에는 문제가 없지만, 재시작 시 가동 시간 이력과 시크릿이 유실됩니다.

### 시크릿 {#secrets}

항상 PaaS의 시크릿 관리자를 통해 주입합니다. `omnitron.config.ts`나
`config/default.json`에는 절대 저장하지 않습니다.

### 데이터베이스 마이그레이션 {#database-migrations}

대부분의 PaaS는 "pre-deploy" 또는 "release" 명령어를 지원합니다:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

데몬 없이 컨테이너화된 릴리스 명령어를 실행할 때는 독립 실행형
`omnitron migrate up --config <file>`을 사용합니다. 새 이미지가 트래픽을 받기 전에
배포당 한 번 실행됩니다.

### 스케일링 {#scaling}

| PaaS | 방법 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | 대시보드 슬라이더(레플리카 수) |
| Render | 요금제 기반; 유료 플랜에서 오토 스케일링 지원 |

PaaS 스케일링은 **수평적**(파드 수 증가)입니다. Omnitron 수준의
스케일링(파드 내 워커 풀)은 `defineSystem`에서 **프로세스별로**
구성합니다. 프로세스에 `instances`를 설정하고 `scaling` 블록(`{ strategy, maxInstances, targetCPU, ... }`)을
지정합니다. 앱 수준의 `scaling` 블록은 없습니다.

### 로그 {#logs}

각 PaaS는 컨테이너의 stdout을 수집합니다. 프로덕션 환경에서는 다음과 같이 운영합니다:

- **Fly** — 실시간 로그 확인은 `fly logs`를 사용하고, Datadog/Logtail로 전송합니다.
- **Railway** — 대시보드 실시간 로그 확인을 사용하고, 웹훅으로 외부 로그 수집기에 연결합니다.
- **Render** — 대시보드 실시간 로그 확인을 사용하고, S3/SIEM으로 로그 스트림을 전송합니다.

프로덕션에서는 `logging.level`을 `'info'`로 설정하고, `'debug'`는
기간이 한정된 장애 조사 시에만 사용합니다.

## 단일 PaaS 서비스에서의 멀티 앱 구성 {#multi-app-on-one-paas-service}

단일 Omnitron 데몬이 하나의 컨테이너 안에서 여러 Titan 앱을
관리할 수 있습니다. `omnitron.config.ts`에서 다음과 같이 구성합니다:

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

이후 PaaS의 멀티 포트 설정(Fly)이나 다중 서비스 구성(Railway)을 통해
각 앱의 포트를 노출합니다.

단일 컨테이너 배포는 비용이 저렴하지만 격리성을 잃게 됩니다.
모든 앱이 컨테이너의 리소스를 공유하기 때문입니다.

## PaaS의 한계 {#paas-limitations}

- **파일시스템의 일시성** — 명시적인 볼륨이 없으면 매 배포마다
  `~/.omnitron/`이 초기화됩니다. 프로덕션 환경에서는 볼륨이 필수입니다.
- **PostgreSQL 호스팅** — 각 PaaS의 관리형 Postgres는 초당 수백 건의
  요청 처리에는 충분합니다. TB 규모의 데이터라면 AWS RDS / GCP Cloud SQL로
  이전하는 것이 좋습니다.
- **컴퓨팅 제한** — PaaS 요금제는 CPU와 RAM 사용량을 제한합니다.
  무거운 워크로드는 이 한계를 금세 초과합니다.
- **클러스터 모드** — Omnitron의 클러스터 및 플릿 패턴은 알려진 주소를 가진
  장기 실행 데몬을 전제로 합니다. PaaS는 컨테이너를 다른 호스트로 자주
  재스케줄링합니다. 대신 리전별 단일 노드 데몬과 관리형 Postgres / Redis를
  함께 사용하는 구성을 권장합니다.

더 세밀한 제어가 필요하다면 [Kubernetes](./kubernetes.md) 또는
[VM에서의 Docker Compose](./docker.md)를 참조합니다.

## 대략적인 비용 규모 {#cost-rough-order}

소규모 프로덕션 구성 기준 월간 대략적인 비용입니다:

| PaaS | 컴퓨팅 + DB + Redis | 합계 |
| ---- | ---------------------- | ----- |
| Fly | 공유 CPU, 2 GB + 소형 DB + 소형 Redis | $30–60 |
| Railway | 스타터 티어 + DB + Redis | $20–50 |
| Render | 스탠다드 플랜 + DB + Redis | $50–100 |

실제 금액은 트래픽에 따라 크게 달라집니다. PaaS는 월 $0–$300 구간에서
가장 유리하며, 그 이상에서는 비용 면에서 Kubernetes와 비슷해집니다.

## 참고 항목 {#see-also}

- [Docker Compose](./docker.md) — 단일 호스트 대안
- [Kubernetes](./kubernetes.md) — PaaS 규모를 넘어설 때
- [베어메탈](./bare-metal.md) — 자체 서버 운영 옵션
- [구성 설정](./../omnitron/configuration.md)
