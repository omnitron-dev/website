---
sidebar_position: 8
id: "ko/omnitron/infrastructure"
slug: "/ko/docs/omnitron/infrastructure"
title: "인프라"
description: "Postgres / Redis / S3 / 커스텀 컨테이너의 선언적 프로비저닝입니다."
locale: "ko"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# 인프라 {#infrastructure}

Omnitron은 인프라를 **애플리케이션의 선언적 의존성**으로 취급합니다. 앱이 필요한 항목(Postgres 데이터베이스, Redis 인스턴스, 커스텀 블록체인 데몬 등 무엇이든)을 선언하면, 소유 스택이 누락된 서비스를 프로비저닝하고 연결 매개변수를 해석하여 앱 시작 시 주입합니다. 노드 할당 또는 외부 관리형 스택은 해당 서비스의 또 다른 사본을 프로비저닝하지 않고 명시적인 연결 설정을 사용합니다.

배치와 바인딩을 검사하려면 [토폴로지 워크스페이스](./topology.md)를 사용하세요.
교차 노드 복구, 리소스 인식 배치 및 데이터 복구는 [컨트롤 플레인 설계](./resilient-control-plane.md)를 따릅니다. 컨테이너를 프로비저닝하는 것만으로는 이러한 보장이 구현되지 않습니다.

`apps/omnitron/src/infrastructure/` 기준으로 검증되었습니다:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 오케스트레이터 서비스
- `service-resolver.ts` — 스택별로 적합한 프로바이더 선택
- `container-runtime.ts` — Docker 프로바이더
- `stack-infra-manager.ts` — 스택별 수명 주기
- `server-registry.ts` — 베어메탈 연결 레지스트리
- `config-normalizer.ts` — 스키마 검증
- `host-ingress.service.ts` — 공유 호스트 인그레스 수명 주기
- `host-ingress-config.ts` — 호스트 게이트웨이 구성
- `infrastructure-gate.ts` — 준비 상태 배리어(의존성이 정상 상태가 될 때까지 앱 시작 차단)
- `phantom-endpoint-janitor.ts` — 유효하지 않은 해석 결과 정리
- `presets/` — 기본 제공 프리셋(postgres, redis, minio, openresty, tor)
- `runtime/` — 프로바이더 런타임 계약
- `types.ts` — 공개 타입
:::

## 두 계층의 선언 {#two-layers-of-declaration}

| 계층 | 선언하는 내용 | 위치 |
| ---- | ------------- | ---- |
| **에코시스템(Ecosystem)** | 전체 프로젝트에 존재하는 서비스 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **앱(App)** | 이 특정 앱이 필요로 하는 서비스 | `config/default.json` → `omnitron: { ... }` |

에코시스템 계층은 "포트 5432에서 다음 데이터베이스들을 포함한 Postgres를 실행한다"고 정의하고, 앱 계층은 "다음 환경 변수를 사용하여 `main` 데이터베이스에 접근해야 한다"고 선언합니다. 리졸버(resolver)가 이 둘을 연결합니다.

## 인프라 소유권 {#infrastructure-ownership}

의존성 탐색은 애플리케이션에 무엇이 필요한지 파악합니다. 하지만 모든 노드에 해당 의존성을 프로비저닝하거나 마이그레이션을 실행할 권한을 부여하지는 않습니다. 스택의 `infrastructureOwnership`이 그 책임을 선언합니다:

| 모드 | 책임 |
| ---- | ---- |
| `stack` (기본값) | 스택이 탐색된 요구 사항을 인프라 선언과 병합하고, 서비스를 프로비저닝하며, 마이그레이션을 소유합니다 |
| `controller` | 생성된 로컬 노드 할당이 컨트롤러가 제공한 연결 설정을 사용하여 애플리케이션을 시작합니다. `managedOrigin`이 소스 프로젝트/스택을 식별합니다 |
| `external` | 스택이 명시적으로 구성된 기존 서비스에 연결해 애플리케이션을 시작합니다. 외부 운영자가 프로비저닝과 마이그레이션을 소유합니다 |

생성된 할당에는 두 필드가 함께 포함됩니다:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

컨트롤러는 소스 스택의 인프라에 대한 책임을 계속 유지합니다. 노드 할당을 재시작할 때 애플리케이션 요구 사항을 새로운 `sample/deployed` 컨테이너로 재해석하거나, 기본 데이터베이스/Redis 엔드포인트를 대체하거나, 마이그레이션을 재실행해서는 안 됩니다. 생성된 할당은 해석된 애플리케이션 구성과 명시적 소스 바인딩을 유지합니다. 이는 Omnitron의 프로비저닝 및 마이그레이션 단계에 적용되며, 애플리케이션 소유의 시작 훅은 여전히 애플리케이션 자체 구성을 따르므로 동일한 소유권 정책을 준수해야 합니다.

비소유(non-owning) 모드는 컨트롤러의 원격/클러스터 스택이 아닌 로컬 애플리케이션 할당에만 적용됩니다. 비소유 모드는 스택 수준 인프라 선언과 `serviceOverrides`를 거부하고, 다른 스택에 속한 에코시스템 기본값을 무시하므로 애플리케이션 연결을 명시적으로 제공해야 합니다. 소유 스택은 일부 의존성만 외부 서비스인 경우 서비스별 외부 오버라이드(external override)를 계속 사용할 수 있습니다. 소유권 진단은 이러한 경우를 사용 불가능한 Docker 데몬과 구분합니다. 외부 준비 상태는 적절한 검사를 통해 엔드포인트 도달 가능성, 자격 증명 및 스키마가 검증될 때까지 **알 수 없음(unknown)**으로 유지됩니다. 프로비저닝을 건너뛰는 것은 데이터베이스가 준비되었다는 증거가 아닙니다.

소유권 새로고침은 스택이 비소유 상태로 전환될 때 더 이상 사용되지 않는 인프로세스 모니터를 해제할 수 있습니다. 이는 컨테이너를 중지하거나 제거하지 않으며, 볼륨을 변경하거나 마이그레이션을 실행하지 않습니다. `managedOrigin`은 있지만 명시적인 소유권 모드가 없는 레거시 할당은 마이그레이션될 때까지 fail-closed 상태로 동작합니다. 바인딩되지 않은 이전 생성 구성은 이름만으로 식별할 수 없으며, 감사된 소스 바인딩과 호환되는 런타임이 필요합니다. 새 생성기는 실행 중인 노드를 소급하여 수정하지 않습니다.

`--keep-infrastructure`를 사용한 유지보수 중지는 지속적인 보존 정책도 유지합니다. 검토된 보존 시작(preservation start)은 프로비저닝이나 설정 및 마이그레이션을 재실행하지 않고 기존 네이티브 리소스를 다시 확인합니다. 일반 시작(plain start) 및 자동 시작(autostart)은 해당 정책을 우회할 수 없습니다. 유지된 릴리스를 재개할 때는 [보존 시작 검토](./cli.md#restart-with-preserved-infrastructure)를 따르세요. 이러한 변경이 의도된 경우에만 별도로 검토된 조정(reconciliation)을 선택하세요.

## 준비 상태에는 필수 서비스 설정이 포함됩니다 {#readiness-includes-required-service-setup}

실행 중인 컨테이너, 성공한 네이티브 헬스 프로브, 그리고 완료된 서비스 설정은 각각 별개의 사실입니다. Omnitron은 이 세 가지를 모두 유지합니다. `postProvision`이 있는 프리셋은 인프라가 준비 상태가 되기 전에 반드시 성공적으로 완료되어야 합니다. PostgreSQL 데이터베이스 생성 및 필수 확장 기능 설치, 그리고 익명 접근이 비활성화된 MinIO 버킷 생성이 필수 설정에 해당합니다. 부분적인 성공만으로는 스택이 준비 상태를 보고할 수 없으며, 진단을 통해 실패한 선언을 식별합니다.

설정 상태와 이유를 확인하려면 `omnitron infra status --stack <project>/<stack>` 또는 `omnitron stack status <project> <stack>`을 사용하세요. Console의 Containers 및 스택 인프라에서도 동일한 증거를 확인할 수 있습니다. Docker health 열은 네이티브 프로브 결과로 유지되므로 실패한 설정 옆에서도 `healthy`로 표시될 수 있습니다. `pending`은 설정이 아직 완료되지 않았음을 의미하고, `ready`는 관찰된 컨테이너 세대에 대한 완료를 확인하며, `failed`는 실패 이유를 포함합니다. 설정 관찰 결과가 없는 경우는 **검증되지 않음(not verified)**으로 간주되며, 이전 데몬이나 네이티브 전용 목록만으로는 설정 성공을 증명할 수 없습니다. 로컬 데몬을 사용할 수 없는 경우 범위가 지정되지 않은 `infra status`는 네이티브 전용 데이터로 표시합니다.

`--stack`을 지정하지 않으면 인벤토리는 현재 머신을 대상으로 합니다. `--stack example/dev`를 지정하면 컨트롤러가 공개 프로젝트와 스택을 해석한 다음, 등록된 소유권 레이블을 기준으로 로컬 컨테이너를 선택합니다. 원격 또는 클러스터 스택의 경우 응답은 해당 노드에서 가져옵니다. 서비스가 0개라고 보고한 노드는 인벤토리를 보고하지 않은 노드와 별도로 식별됩니다. 노드별 커버리지가 불완전하면 0이 아닌 종료 코드를 반환하며 응답한 노드의 행은 유지합니다. 컨트롤러가 요청된 스택을 해석할 수 없으면 명령이 실패를 보고합니다.

실패한 설정은 네이티브 상태가 허용하는 범위 내에서 제한된 백오프(bounded backoff)로 재시도됩니다. 이는 다른 면에서 정상인 컨테이너를 재시작하지 않습니다. 새 컨테이너 ID, 재시작 시각 또는 변경된 설정 선언은 이전 확인 결과를 무효화합니다. 백엔드 핸드오프 시 관찰 결과는 보존되며, 네이티브 폴링이 실패한 설정 상태를 지울 수 없습니다. 이전 백엔드는 롤백 후 이러한 새로운 설정 진단을 강제하지 않습니다.

커스텀 프리셋 훅은 멱등성(idempotent)을 가져야 하며 필수 단계가 실패하면 예외를 던져야 합니다. PostgreSQL 확장 기능은 선택한 이미지에 존재해야 합니다. MinIO 설정 재시도는 이전 구성으로 생성된 버킷에 대해서도 `anonymous=none`을 복원합니다. 설정 오류는 Titan 진단을 사용하며 텍스트 길이를 제한하기 전에 알려진 서비스 자격 증명을 마스킹(redact)합니다. 인프라 준비 상태 결과는 애플리케이션 스키마 마이그레이션, 외부 서비스 또는 엔드투엔드 애플리케이션 정상 상태를 보장하지 않으며, 이러한 항목에는 별도의 검사가 있습니다.

네이티브 회귀 검사 `node test/runtime/preset-readiness.mjs dist`(빌드 후 `apps/omnitron`에서 실행)는 캐시된 PostgreSQL 및 MinIO 프리셋 이미지를 필요로 합니다. 이 검사는 네트워크나 게시된 포트가 없고 CPU/메모리가 제한되며 메모리 기반 데이터를 사용하는 프라이빗 컨테이너만 생성한 뒤, 검사 후 해당 컨테이너들을 정확히 제거합니다.

## 에코시스템 계층 — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

각 항목에 대해 두 가지 형식이 지원됩니다:

- **프리셋 축약형** — `{ preset: 'postgres', config?: {...} }`. 프리셋 레지스트리가 이를 전체 `IServiceRequirement`로 확장합니다.
- **전체 요구 사항** — 커스텀 서비스를 위한 직접 `IServiceRequirement` 객체.

### 기본 제공 프리셋 {#built-in-presets}

| 프리셋 | 타입 | 기본 포트 | 비고 |
| ------ | ---- | --------- | ---- |
| `postgres` | database | `5432` | 확장 기능, 데이터베이스, 버전 구성 가능 |
| `redis` | cache | `6379` | `maxmemory` 정책 구성 가능 |
| `minio` | storage | `9000` (API), `9001` (console) | 버킷, 쿼터, 공개/비공개 설정 |
| `openresty` | gateway | `8080` | `configDir` 마운트, 핫 리로드 가능한 Lua |
| `tor` | daemon | 구성 가능 | 히든 서비스 지원 |

프리셋은 버전이 관리됩니다. omnitron 버전을 올리면 프리셋 기본값이 변경될 수 있지만, 각 프로젝트는 자체 에코시스템 구성을 고정합니다.

### 레거시 형식 {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

하위 호환성을 위해 여전히 작동하지만, 앞으로는 통합된 `services: { ... }` 맵이 표준 형식입니다.

## 앱 계층 — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

각 앱의 `config/default.json`에 다음과 같이 작성합니다:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

리졸버는 이를 에코시스템 수준 선언과 병합하여 앱별 환경 변수 주입을 생성합니다.

### 축약 불리언 표기 {#shorthand-booleans}

| 선언 | 동작 |
| ---- | ---- |
| `"database": true` | 공유 Postgres에 이 앱을 위한 데이터베이스를 자동 생성하고 `DATABASE_URL`을 주입합니다 |
| `"database": { "dialect": "mysql" }` | 방언(dialect) 힌트입니다(프리셋 아키텍처는 대안을 지원하지만, 현재 기본 내장된 것은 `postgres`뿐입니다) |
| `"redis": true` | 공유 Redis 컨테이너에 Redis DB 인덱스를 자동 할당하고 `REDIS_URL`을 주입합니다 |
| `"s3": true` | 공유 MinIO의 기본 버킷을 사용합니다(`image` / `docker.image`로 고정하지 않는 한 기본 제공 MinIO Dockerfile에서 빌드됩니다) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 쿼터가 지정된 명명된 버킷을 생성합니다 |

`database.dedicated`와 `redis.dedicated`는 향후 호환성을 위해 TypeScript 인터페이스에 존재하지만 리졸버가 **읽지 않습니다** — 스택 내 모든 앱은 하나의 PostgreSQL 컨테이너(별도 데이터베이스)와 하나의 Redis 컨테이너(별도 DB 인덱스)를 공유합니다. 앱에 격리된 서버가 필요한 경우 별도의 스택을 사용하거나 명시적인 `serviceOverrides.external` 호스트를 사용하세요.

### 커스텀 인프라 {#custom-infrastructure}

프리셋 외의 인프라가 필요한 앱의 경우, `infrastructure: { <name>: {...} }` 아래에 전체 `IServiceRequirement`를 선언하세요.

## `IServiceRequirement` — 범용 형식 {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### 환경 변수 템플릿 {#env-variable-templating}

`env` 값은 세 가지 템플릿 플레이스홀더를 지원합니다:

| 템플릿 | 해석 결과 |
| ------ | --------- |
| `${host}` | 프로비저너가 해석한 호스트명 / IP |
| `${port:<name>}` | 지정된 포트 이름에 대해 해석된 포트 |
| `${secret:<name>}` | 런타임에 복호화된 시크릿 값 |

예시:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

앱은 시작 시 리터럴 `SEARCH_URL=http://localhost:9200`과 `SEARCH_API_KEY=<decrypted value>`를 전달받습니다.

### 네트워크 모드 {#network-modes}

`networkMode`를 사용하면 하나의 선언으로 환경에 따라 다르게 프로비저닝할 수 있습니다:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

스택 수준이나 환경 변수를 통해 `networkMode`를 설정하면 리졸버가 일치하는 변형(variant)을 선택합니다. 스택 오버라이드가 이미 기본 `networkMode`를 선언한 서비스의 `networkMode`를 전환할 때는 활성 프로비저너(`docker` 또는 `bareMetal`)에 대해 선언된 변형이 반드시 있어야 합니다. 또한 기본 블록에 존재하는 모든 명령 또는 템플릿 필드(Docker의 경우 `command`/`entrypoint`, 베어메탈의 경우 `unitTemplate`/`configTemplate`/`installCommand`)는 원래 네트워크의 명령을 암묵적으로 상속하는 대신 변형이나 오버라이드에서 명시적으로 제공해야 합니다.

## 프로비저닝 흐름 {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**인프라 게이트**(`infrastructure-gate.ts`)는 모든 `critical: true` 서비스가 정상 상태가 될 때까지 앱 시작을 차단합니다. 비핵심(non-critical) 서비스는 최선 노력(best-effort) 방식으로 처리됩니다.

## 스택 수준 오버라이드 {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

`IServiceOverride` 구조:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 프로비저닝을 비활성화하고 기존 서버를 가리킵니다.
- `docker: { ... }` — Docker 설정을 오버라이드합니다.
- `bareMetal: { ... }` — 베어메탈 설정을 오버라이드합니다.
- `startupTimeout?: number` — 시작 준비 완료 제한 시간(ms)을 오버라이드합니다.
- `critical?: true` — 이 스택에서 선택적 서비스를 필수 서비스로 승격합니다. 앱 범위 오버라이드(`app/service`)는 공유된 `critical: true`를 완화할 수 없습니다.
- `internalProbeAuth?: 'basic' | 'digest'` — `/run/probe/health.netrc`에 마운트된 전용 읽기 전용 `probe-netrc` 볼륨을 사용하여 [제한된 JSON-RPC 상태 프로브](#bounded-jsonrpc-probes)를 강제합니다(`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, 인라인 `jsonrpc.auth` 없음). 앱 범위 오버라이드는 공유된 `internalProbeAuth`를 변경할 수 없습니다.
- `disabled: true` — 이 스택에서 해당 서비스를 완전히 건너뜁니다.

오버라이드는 `<appName>/<serviceName>` 키를 사용하여 앱 범위로 지정할 수도 있습니다:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 프로바이더 {#docker-provider}

Docker는 `dev` / `test` 스택의 기본 프로바이더입니다. 프로바이더는 다음 작업을 수행합니다:

1. 로컬에 없는 경우 이미지를 풀(pull)합니다.
2. 컨테이너 네트워크가 없으면 생성합니다.
3. 선언된 포트, 볼륨 및 환경 변수로 컨테이너를 시작합니다.
4. 정상 상태(healthy)가 되거나 `startupTimeout`에 도달할 때까지 Docker의 헬스체크를 폴링합니다.
5. 리졸버에 `ContainerState`를 보고합니다.

컨테이너 수명 주기는 지속적으로 조정(reconcile)됩니다. 프로바이더는 선언된 서비스와 실행 중인 컨테이너가 일치하는지 주기적으로 확인합니다. 드리프트(drift)가 발생한 컨테이너는 재시작되고, 고아(orphaned) 컨테이너는 제거됩니다.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

`volumes`는 배열이 아니라 **맵**(`name → path | spec`)이며, 컨테이너 환경 변수는 `env`가 아니라 `environment`입니다. `privileged` / `capabilities` 필드는 없습니다.

#### 격리된 내부 서비스 그룹 {#isolated-internal-service-groups}

`docker.network: { name: '<group>', internal: true }`를 설정하면 서비스가 소유권 레이블(`omnitron.network-group`, `omnitron.network-id`)이 지정된 `omni-internal-<sha256([project, stack, group])>` 이름의 스택 로컬 격리 Docker 브리지에 참여하게 됩니다. 일반 네트워크 및 축약된 Docker 네트워크 ID는 내부 그룹에 참여할 수 없습니다. 내부 서비스에는 엄격한 보안 강화(hardening) 규칙이 적용됩니다:

- **무인 재시작 및 권한 상승 금지:** `restart`의 기본값은 `'no'`이며 `'no'`여야 합니다(보존된 종료 코드 255 무인 재시작도 비활성화됨). `critical`은 `false`일 수 없으며, `extraHosts`, `docker.sock` 마운트, 호스트 네임스페이스 및 권한 상승이 금지되고, 게시된 리스너는 루프백 전용(`127.0.0.1`)으로 제한됩니다.
- **명시적 포트 게시(`publishPorts`):** 루프백 리스너를 비어 있지 않은 고유한 명명된 포트 목록으로 제한합니다. 애플리케이션 환경 변수 템플릿 `${port:<name>}`은 게시된 포트만 참조할 수 있으며, 컨테이너 상태 검사는 계속 내부 컨테이너 포트를 사용하고, 앱 범위 오버라이드는 공유된 `publishPorts` 목록을 제거하거나 확장할 수 없습니다.
- **Rootless 프라이빗 볼륨 고정:** 새 명명된 볼륨은 로컬 rootless Docker 엔진(`name=rootless`)에서 비어 있는 `_data` 디렉터리로부터만 할당되며, `omnitron.volume-owner`, 새로운 UUIDv4 `omnitron.volume-creation`, 그리고 검증된 이전(predecessor) 재생성 간에만 승계되는 SHA-256 `omnitron.internal-volumes` 영수증을 기록합니다.
- **워커 관찰:** 컨트롤러는 `managedServiceGroups`를 노드 할당으로 전파하고, 시작 전에 컨테이너·프로세스·엔드포인트 ID를 고정하며, 해당 앱의 감독 대상 프로세스를 `critical: true`로 강제하고, `RUNTIME_CONTEXT.observeInternalGroup(group)`을 노출합니다(이 메서드는 모든 워커와 시작 릴리스가 온라인 상태로 확인된 경우에만 `workersReady: true`를 반환합니다). 자세한 내용은 [오케스트레이터 — 내부 서비스 관찰](./orchestrator.md#internal-service-group-observation)을 참조하세요.

### 컨테이너 리소스 제한 {#container-resource-limits}

`docker.resources`는 동일한 할당기를 통해 서비스 컨테이너와 Docker 애플리케이션 모두에 적용됩니다:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

메모리 크기는 Docker의 이진 단위를 사용합니다. 양수 RAM 제한 또는 예약(reservation)은 최소 6 MiB 이상이어야 하며, 예약은 0이 아닌 하드 제한(hard limit)을 초과할 수 없습니다. 예약은 하드 상한이 아니라 소프트 목표치입니다. 메모리 또는 CPU 값을 0으로 설정하면 해당 제한이 제거되며 스왑을 구성하지는 않습니다. CPU 값은 유한하고 음수가 아니며 나노 CPU 단위로 정확하게 표현 가능해야 합니다. 공유 메모리 크기를 0으로 설정하면 Docker 기본값이 선택됩니다. 최상위 `docker.shmSize`가 존재하면 `docker.resources.shmSize`를 오버라이드합니다.

검증은 네트워크, 볼륨 또는 컨테이너를 생성하기 전에 실행됩니다. 생성 후 Omnitron은 CPU 할당량 오버라이드를 포함한 실제 Docker `HostConfig`를 확인합니다. 원하는 사양(desired-spec) 레이블만으로는 제한이 적용되었다는 증거가 되지 않습니다. 동일한 관찰 결과가 인프라 조정(reconciliation) 및 핸드오프(handoff) 인수에도 사용됩니다.

**기존 배포:** 이전 버전에서는 리소스 선언을 Docker에 전달하지 않은 채 유지할 수 있었습니다. 이제 조정(reconciliation) 단계에서는 상태 저장(stateful) 서비스를 포함하여 이러한 컨테이너를 재생성이 필요한 대상으로 보고합니다. 유지보수 기간 전에 실행 계획, 명명된 볼륨, 이미지 고정(pin) 및 실제 제한을 확인하세요. 백엔드 핸드오프는 일치하지 않는 인프라를 조용히 수용하지 않고 거부해야 하며, 재생성이 필요한 경우 대체 컨테이너 ID가 예상됩니다. 기존 명명된 볼륨은 재사용되지만, 컨테이너 교체 중에는 서비스가 중단됩니다.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

명명된 볼륨은 필요할 때 생성되며 컨테이너 재시작 후에도 유지됩니다. 바인드 마운트(bind mount)는 호스트 경로를 있는 그대로 읽습니다.

## 베어메탈 프로바이더 {#bare-metal-provider}

`prod` 스택(또는 Docker를 사용하지 않으려는 환경)에서는 베어메탈 프로비저닝 힌트를 선언합니다. 이 힌트는 대상 호스트에서 서비스를 설치·탐색·검증하는 방법을 Omnitron에 알려줍니다:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

직접 관리하지 않는 외부 호스트의 경우 `external: { host, ports }`가 포함된 스택 `serviceOverride`를 사용하는 것이 좋습니다(아래 참조). 이렇게 하면 프로비저닝이 비활성화되고 연결만 구성됩니다.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

여기에는 별도의 서비스 디스커버리 계층(`consul` / `k8s` 프로바이더 등)이 없으며, 베어메탈 설정은 설치 방식과 디스크상 레이아웃을 정의합니다. 실행 중인 외부 엔드포인트는 `serviceOverrides.external`을 통해 연결합니다.

### 호스트 패키지 추적 {#tracking-host-packages}

호스트 의존성은 해당 패키지를 사용하는 베어메탈 변형(variant) 아래에 선언합니다. 예를 들어, 시스템 Tor 프록시를 사용하는 서비스는 호스트 배포판의 안정 릴리스(stable release)를 추적할 수 있습니다.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

선택적 HTTPS 저장소는 `<VERSION_CODENAME>/main` 바이너리 채널을 선택합니다. 범위가 지정된 `Signed-By` 키와 함께 노드에 구성하세요. 저장소가 지정되지 않으면 호스트의 APT 정책이 후보(candidate)를 선택합니다. `Requires=tor@default.service`와 같은 systemd 의존성은 서비스 시작 순서를 정할 뿐 패키지 버전 제약을 포함하지 않습니다.

`omnitron infra inspect <project>/<stack>`는 로컬 인덱스를 읽어 설치된 버전, 후보 버전, 패키지 보류(hold) 및 소스 불일치를 보고합니다. 관리자는 Console의 **Stacks → Diagnose → Inspect hosts**에서 동일한 근거 데이터를 확인할 수 있습니다. 스택 프로비저닝은 버전을 확인하기 전에 권한이 없는 프라이빗 `0700` APT 상태 디렉터리에서 패키지 목록을 새로 고칩니다. 미리보기에는 새로 추가되는 전이적 의존성(transitive dependencies)이 나열됩니다. 프로비저닝은 선택 항목을 다시 검사하여 제거, 다운그레이드, 다른 설치된 패키지의 변경 또는 의존성 집합 변경을 거부합니다. 패키지 관리자 스크립트가 서비스를 재시작할 수 있으므로 운영 중 업그레이드는 유지보수 기간에 검토하세요. 패키지 검사는 검사(inspection) 및 프로비저닝 시 실행됩니다. 배포 사이에 업데이트가 필요한 경우 호스트에 예약된 패치 유지보수를 구성하세요.

배포판 패키지 대신 검증된 아카이브 형태로 제공되는 베어메탈 서비스의 경우 `binaryRelease`(`name`, `version`, `executables`, 그리고 `url`, `sha256` 및 선택적 `directory`를 포함하는 아키텍처별 `archives[arch]`)를 선언하세요. 프로비저닝은 호스트의 Python 3.9+ 검증기를 사용하여 아카이브 다이제스트를 검증하고 `/opt/omnitron/binaries/<name>/<version>` 아래에 실행 파일을 압축 해제합니다.

Docker `tor` 프리셋은 별도의 패키지 수명 주기를 가집니다. Alpine 3.24 엔트리포인트는 컨테이너에 이미 패키지가 설치되어 있는 경우를 포함하여 시작 시 안정(stable) 브랜치에서 Tor를 확인합니다. 실행 중인 프로세스는 재시작될 때까지 현재 바이너리를 유지합니다. 시스템 프록시와 어니언 게이트웨이(onion gateway)는 각각 독립적으로 검사하세요.

## 컨테이너 상태 {#container-state}

`OmnitronInfra` RPC 서비스는 다음을 노출합니다:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps`가 이 정보를 출력합니다.

상태(health)는 컨테이너가 `running` 상태일 때만 유효한 현재 Docker 프로브 결과입니다. 중지(stopped), 일시 중지(paused) 또는 재시작(restarting) 중인 컨테이너는 수명 주기 상태와 `health: none`을 보고하며, 이전 실행에서 Docker가 저장한 프로브는 현재 판정으로 재사용되지 않습니다. `IStackInfraStatus['services'][name]`의 `startedAt` 및 `healthCheck`(`{ completedAt, exitCode }`)는 컨테이너가 `running`이고 `exitCode`가 안전한 정수이며 나노초 정밀도 비교를 통해 `completedAt >= startedAt`임이 확인된 경우에만 채워집니다. 동일한 밀리초 내에 발생했더라도 이전 컨테이너 인스턴스의 프로브는 무시됩니다. `healthCheck`는 마지막으로 완료된 네이티브 프로브의 진단 메타데이터입니다(집계된 `health`와는 별개이며, 더 최신 프로브가 완료되지 않은 동안에는 폴링 간에 동일한 값이 반복될 수 있습니다). 보존 허용(preservation admission) 및 `doctor`(`infra.health-probe`)는 최신 네이티브 프로브를 필수로 요구합니다. 현재 `(containerId, startedAt)`에 대해 가장 최근 완료된 프로브가 누락되었거나, 오래되었거나(기본 60초 또는 `interval + timeout` 초과), 실패(`exitCode !== 0` 또는 `failingStreak > 0`)한 경우 Docker의 집계된 `healthy` 문자열만으로는 충분하지 않습니다. 보존 사전 점검(preservation preflight)은 변경되지 않은 정상 컨테이너 세대에 오래되었거나 실패한 프로브가 남아 있는 경우 `probe-pending`을 보고하여(시작 후 수락 단계가 관찰 제한 시간 내에서 대기할 수 있도록 함) 프로브 근거를 확립할 수 없을 때는 `probe-unverified`로 차단합니다. 종료 실패, OOM kill 및 그 원인은 `error`에서 계속 확인할 수 있습니다. 동일한 측정값이 CLI, Console(**Not ready**) 및 토폴로지에 전달됩니다.

로컬 Docker 데몬이 재시작된 후 종료 코드 `255`로 종료된 `always`/`unless-stopped` 보존 컨테이너는 형제(sibling) 컨테이너가 2분 이내에 재시작된 경우 자동으로 복구되며, 다시 로드된 체크아웃 게이트웨이는 마운트된 트리와 Lua 바이트를 교체 워커와 대조하여 검증합니다(이전 백엔드와의 브리지에는 `omnitron stack revalidate --checkout-restart` 또는 `xec update revalidate`를 사용하세요).

## 조정 루프 {#reconcile-loop}

데몬 내부에서는 주기적인 조정자(reconciler)가 실행됩니다:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

조정자는 30초마다 실행되며, 요청 시(`omnitron infra up` /
`infra down`)에도 즉시 실행됩니다.

### 변경된 선언 적용 {#applying-changed-declarations}

프로젝트 설정을 다시 읽은 뒤 중지되었거나 실패한 스택을 시작하면
현재 인프라 선언을 다시 해석합니다. 로컬 관리자와 수신 노드는
동일한 프로비저닝 경로를 통해 이 계획을 적용합니다. 기존 옵저버는
재사용되며, 첫 번째 선언은 영구 캐시가 아닙니다. 이미 실행 중인
스택을 시작하는 작업은 멱등성을 유지하며 설정 변경 사항을 배포하지 않습니다.

이미지, 환경 변수, 마운트, 명령 또는 네이티브 헬스 체크가 변경되면
일반적인 사양 조정을 거칩니다. 영향을 받는 컨테이너만 다시 생성되며,
변경되지 않은 서비스는 네이티브 식별자를 그대로 유지합니다. 명명된 볼륨(named volume)은
그대로 유지됩니다. 데이터베이스나 버킷 설정을 변경하면 컨테이너 사양이
변경되지 않았더라도 이전 준비 상태(readiness) 결과가 무효화되며,
필수 설정이 다시 성공해야 합니다. 컨테이너 교체는 해당 서비스에 중단을
일으킬 수 있으므로, 변경된 선언을 적용하기 전에 중단 일정을 계획하고
데이터/스키마 호환성을 확인하세요.

이전 정의를 교체하기 전에 전체 후보가 먼저 해석됩니다.
이전 헬스 스윕(health sweep), 네이티브 조정 및 엔드포인트 정리가 먼저 드레인(drain)됩니다.
동일한 스택에 대해 동시 프로비저닝, 중지, 소유권 갱신 또는 백엔드 핸드오프가
충돌하는 작업을 조용히 승인할 수 없습니다. 재시도가 실패하면 진단 및
재시도를 위해 옵저버와 수락된 목표 상태(desired state)를 유지합니다.
해석이 유효하지 않으면 이전 정의를 그대로 둡니다.

선언을 제거하면 옵저버가 해제되지만, 해당 컨테이너나 데이터는
삭제되지 **않습니다**. 명시적인 제거에는 여전히 스택이 소유한 리소스에 대한
일반적인 검토 기반 중지 경로가 필요합니다. 모니터링 전용 소유권 갱신 역시
별도로 유지되며, 유지된 컨테이너의 사양을 변경할 수 없습니다.

빌드 후 `apps/omnitron`에서
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`을
실행하면 유지된 볼륨 센티넬(sentinel)과 함께 네이티브 재구성, 멱등적 재시도
및 검토된 중지/시작을 검증할 수 있습니다. 이 픽스처는 캐시된 `alpine:3.24`에서
격리된 두 개의 컨테이너를 사용하고 포트를 게시하지 않으며, 검증 후 자체 컨테이너와
임시 볼륨만 제거합니다.

### 중지한 컨테이너가 다시 시작되는 경우 {#a-container-you-stopped-comes-back}

이는 운영자가 가장 먼저 마주치는 분기 동작으로, 다른 현상으로
오해하기 쉽습니다. **실행 중이 아닌 선언된 서비스는 한 틱(tick) 이내에
다시 시작됩니다** — 중지한 지 최대 30초 후에 `docker stop`이
취소된 것처럼 보입니다. 데몬은 `Service not running — auto-restarting` 로그를 남깁니다.

인프라 장애를 재현하기 전에 알아둘 점이 있습니다.
`docker stop sample-dev-redis`는 서비스를 계속 중지 상태로 두지 않고
다음 조정 틱까지만 유지됩니다. 컨테이너 자체의 `RestartCount`는 `0`으로
유지되지만(Docker가 재시작한 것이 아니므로) `StartedAt`은 변경되며,
이를 통해 Docker 재시작 정책과 구분할 수 있습니다. 서비스를 계속 중지 상태로
유지하려면 `omnitron infra down`을 통해 중지하거나(이는 조정자가 수정하는
드리프트가 아니라 선언된 의도입니다), 데몬이 관리하지 않는 일회성 컨테이너를 실행하세요.

### 재시도를 중단하는 시점 {#when-it-stops-trying}

재시작에 실패하면 지수 백오프(exponential backoff)가 적용됩니다. 30초에서 시작해
두 배씩 증가하며 최대 15분까지 늘어납니다. 실행 중이지만 **비정상(unhealthy)** 상태인
컨테이너의 복구에도 동일한 지연이 적용되며, 새 컨테이너가 정상 상태가 되지 못한
성공적인 생성을 포함해 모든 재생성 시도를 횟수에 포함합니다. `starting`,
알 수 없는 헬스 상태, 성공적인 생성 호출만으로는 복구가 완료된 것으로 간주하지 않습니다.
실패한 필수 설정 없이 `healthy` 상태로 관찰된 실행 중인 컨테이너(또는 네이티브
프로브를 선언하지 않은 컨테이너)는 지연을 초기화합니다. 백오프 상태는
데몬의 진단 로그에 계속 표시됩니다.

비정상 상태 복구에는 다음 조건이 모두 충족되어야 합니다:

- 동일한 전체 컨테이너 ID 및 `StartedAt`에 대해 완료되었으나 실패한 서로 다른
  Docker 프로브가 있어야 합니다. 캐시된 결과 하나를 다시 읽는 것은 별도의
  실패로 간주하지 않습니다.
- 해당 비정상 인스턴스를 처음 유효하게 관찰한 시점으로부터 최소 60초가 경과해야
  하며, 그 시점 이후에 새로운 실패가 발생해야 합니다.
- 마지막 프로브가 60초를 초과하여 오래되지 않았고, 미래 시점이거나 현재
  컨테이너 시작 시점 이전의 날짜가 아니어야 합니다. 네이티브 증거가 누락되었거나
  유효하지 않으면 컨테이너를 그대로 두고 복구가 대기 중인 이유를 로그에 남깁니다.
- 재시도 지연 시간이 만료되었으며 제거 직전에 새로운 네이티브 검사를 수행해야
  합니다. 이미 복구, 재시작 또는 교체된 컨테이너는 해당 결정을 취소합니다.

Docker 자체의 `restarting` 상태는 네이티브 재시작 정책에 맡겨집니다.
자동 헬스 복구와 일반 프로비저닝은 동일한 컨테이너별 변경 잠금(mutation lock)을
사용하며, 둘 다 모니터링 소유권을 넘기기 전에 드레인됩니다. 일치하는 Omnitron
할당 레이블이 있는 정확한 네이티브 ID만 제거할 수 있습니다. 프로브 명령 출력은
`healthCheck`에서 제외되며, 메타데이터에는 완료 시간과 종료 코드만 포함되므로
명령 출력이 이 진단 필드를 통해 유출될 수 없습니다.

백엔드 핸드오프는 네이티브 실패 증거와 재시도 지연을 유지합니다. 이전 스냅샷을
가져오면 새 확인 창(confirmation window)이 시작됩니다. 과거 폴링 횟수만으로는
별개의 실패를 증명할 수 없기 때문입니다. 이전 백엔드로 롤백하면 해당 버전의
복구 정책이 복원되며, 최신 버전의 안전 보장은 유지되지 않습니다.

Docker의 실제 프로브 타임스탬프와 경과된 유예 시간을 확인하려면 빌드 후
`apps/omnitron`에서 `node test/runtime/native-health-recovery.mjs dist`를
실행하세요. 이 테스트는 0.25 CPU, 32 MiB 메모리, 네트워크/포트/볼륨이 없는
일회용 컨테이너 하나에서 캐시된 `alpine:3.24` 이미지를 사용합니다. 최소 60초 동안
실제 실패와 복구를 관찰한 뒤 자체 컨테이너만 제거합니다.

## 팬텀 엔드포인트 정리기 {#phantom-endpoint-janitor}

충돌하거나 제거된 앱은 상태 저장소에 오래된 환경 변수 주입을
남깁니다. 팬텀 정리기(phantom janitor)는 이를 정리합니다:

- 제거된 앱에서만 참조하는 엔드포인트 → 팬텀(phantom)으로 표시됩니다.
- 보관 기간(retention window)보다 오래된 팬텀 엔드포인트는
  상태 저장소에서 삭제됩니다.
- 기본 Docker 컨테이너는 명시적으로 요청하지 않는 한 제거되지 않습니다
  (운영자가 데이터를 유지하려 할 수 있기 때문입니다).

## 인프라의 시크릿 {#secrets-in-infrastructure}

서비스별로 `secrets`를 통해 선언합니다:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

`:` 앞의 문자열은 템플릿에서 사용되는 논리적 이름이며,
`{ secret: 'X' }`는 데몬의 암호화된 시크릿 저장소
(`omnitron secret set X ...`)에 있는 키를 가리킵니다. 시크릿은
**주입 시점에** 해석되며 디스크에는 절대 기록되지 않습니다.

## 서비스별 헬스 체크 {#health-checks-per-service}

헬스 체크는 중첩된 프로브 블록 집합이 아니라 단일 판별형
`{ type, target }` 쌍입니다:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

네 가지 프로브 유형(`http`, `tcp`, `command`, JSON-RPC 2.0 데몬 및
RPC 노드용 `jsonrpc`)이 있습니다. 인프라 게이트는 이를 사용하여
종속 앱의 시작 게이트를 언제 해제할지 결정합니다.

### 제한된 JSON-RPC 프로브 및 비공개 프로브 계정 {#bounded-jsonrpc-probes}

JSON-RPC 헬스 체크는 `boundedProbe: true`를 선택하지 않는 한 기존 `CMD-SHELL`
명령과 `containerSpecHash`를 유지합니다(명시적인 `docker.healthCheck`가 항상
우선합니다). `boundedProbe`를 전환하면 불변의 Docker 헬스 체크가 변경되므로
양방향 모두에서 검토된 컨테이너 교체가 필요합니다(`--infrastructure preserve`는
사양 불일치를 거부합니다):

- **예산화된 타임아웃 및 안전한 `curl` 플래그:** 외부 Docker `timeout >= 2ms`
  (기본값 `'10s'`)가 필요합니다. Omnitron은 총 전송 시간 예산을 Docker 타임아웃의
  80%로, 연결 타임아웃을 그 절반인 최대 `2s`(최소 `1ms`; 예: `10s` → 연결 `2s`,
  `--max-time` `8s`)로 설정하고 `curl -q -sf --globoff --noproxy '*'`를 실행하여
  `.curlrc`, 프록시 및 URL 글로빙을 비활성화합니다. `requireResult`가 없으면
  외부 셸을 `exec curl ... --output /dev/null`로 대체합니다.
- **엄격한 JSON-RPC 2.0 검증(`requireResult: true`):** `boundedProbe: true`,
  컨테이너 내부의 `curl` 8.4+ 및 `jq`가 필요합니다. `--max-filesize 65536`
  (64 KiB)로 응답 크기를 제한하고 curl 종료 코드 `0`, HTTP `200`, 그리고 단일
  JSON-RPC 2.0 객체(`jsonrpc == "2.0"`, `id == "health"`, `error` 필드 없음,
  `has("result")`, `.result != null` — `false`와 `0`은 유효 — 및 유한한 숫자)를
  검증합니다. `jq`가 없으면 프로브가 실패하며, 프로브 출력이 유출되지 않도록
  본문과 파싱 오류는 폐기됩니다.
- **엄격한 스트리밍 프로필(`resultProfile: 'strict-v1'`):** `boundedProbe: true`,
  `requireResult: true`, 외부 Docker `timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+,
  `jq` 1.7+(`--stream`), GNU coreutils `timeout`(`--foreground` 없는 프로세스 그룹
  시그널링), 그리고 종료된 하위 프로세스를 회수(reap)하는 컨테이너 init이 필요한
  선택적 보안 강화(hardening) 옵션입니다. `curl`은 Docker 타임아웃의 70%
  (`--max-filesize 65536`)를 할당받고, 80% 시점에 동작하는 독립적인
  `LC_ALL=C timeout --signal=KILL` 워치독이(멈춘 `jq` 파서를 포함한) 전체
  프로세스 그룹을 종료하며, `jq -ne --stream`은 `jq`가 이를 병합(collapse)하기 전에
  중복 최상위 엔벨로프 필드(이스케이프된 표기 및 서로소인 객체 값 포함), 중첩 깊이
  `> 64`, 비유한/NaN 숫자를 거부합니다. `resultProfile`을 생략하면 기존에
  생성되던 명령이 바이트 단위로 동일하게 유지됩니다.
- **볼트에서 프로비저닝된 프로브 자격 증명(`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)로
  자격 증명을 프로비저닝하거나 순환할 수 있으며, 이 명령은
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`(`0700` 디렉터리 내 `0600` 권한)를
  기록합니다. `docker.volumes`에 **상위 디렉터리**를 읽기 전용(`readonly: true`)으로
  마운트한 다음(직접 파일 바인드 마운트는 원자적 순환 시 이전 inode를 고정하므로 절대
  사용하지 마세요), `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`를 설정하고 인라인 `auth`는
  생략하세요. 격리된 서비스 그룹에서 스택 재정의(stack override)
  `internalProbeAuth: 'basic' | 'digest'`를 설정하면 `boundedProbe: true`,
  `requireResult: true`, `resultProfile: 'strict-v1'`과 함께 다이제스트나 영수증(receipt)에
  자격 증명을 기록하지 않고 컨테이너 생성 후 고정된 로컬 `health.netrc` inode로부터
  채워지는 `/run/probe/health.netrc` 위치의 전용 읽기 전용 `probe-netrc` 볼륨 마운트가
  자동으로 강제됩니다(인라인 `jsonrpc.auth`는 금지됩니다). 쿠키 인증 데몬에는
  사용자 지정 `command` 또는 `docker.healthCheck`가 필요합니다.

## API 게이트웨이 통합 {#api-gateway-integration}

`gateway`가 구성되면(프리셋 또는 사용자 지정) Omnitron은 사용자의
`configDir`과 자동 생성된 업스트림 맵(`gateway-render.ts` 및
`presets/gateway-openresty.ts`에서 렌더링됨)을 결합해 OpenResty 설정을
구체화(materialise)합니다.

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

즉, 앱 프로세스의 포트가 바뀌더라도 운영자가 작성한 nginx 설정은
변경되지 않으며, 생성된 업스트림 맵이 항상 현재 위치를 가리킵니다.
로컬 Unix 도메인 소켓으로 라우팅할 때는 `GATEWAY_UPSTREAM_TRANSPORT=unix`를
설정하세요. Omnitron은 TCP 업스트림이 필요할 때만 조건부로 호스트 TCP
방화벽 규칙을 엽니다.

## 호스트 소유 공개 인그레스 {#host-owned-public-ingress}

멀티테넌트 프로덕션 Linux 호스트의 경우, `OmnitronInfra`는 애플리케이션 스택 및 데몬 재시작과 독립적으로 하나의 공개 OpenResty 컨테이너를 소유합니다. 이 컨테이너는 전용 `omnitron.host-ingress.*` 레이블을 가지며, 스택 정리나 일반적인 `infra down` 명령에 의해 선택되지 않도록 `omnitron.managed`, 프로젝트 및 스택 레이블을 의도적으로 생략합니다. 상태 정보와 프라이빗 불변(immutable) 인증서 스냅샷은 `~/.omnitron/host-ingress`에 저장됩니다(제한적인 권한으로 백업하세요). 게시는 `@sha256:...` 다이제스트로 고정된 이미지에 대해 `--pull never`, Linux `flock` 잠금, 그리고 제한된 컨테이너 리소스(`1` 워커, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs)를 사용합니다.

호스트를 한 번 설정합니다(설정 이후에는 변경할 수 없으며, 제어 리스너는 `127.0.0.1`에만 바인딩됩니다):

```bash
omnitron --json infra ingress configure host.json
```

`host.json`에는 `image`(`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` 및 `proxyPolicy`(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 또는 `{ "mode": "direct", "trustedCidrs": [] }`)를 지정합니다. 알 수 없는 HTTP 호스트와 알 수 없는 TLS SNI는 거부됩니다.

애플리케이션은 전체 `(project, stack, app)` 소유자 튜플을 키로 사용하는 compare-and-swap 세대(generation)를 통해 라우트를 게시합니다(`expectedGeneration: null`은 최초 게시에만 사용되며, 업스트림은 리터럴 `127.0.0.1` 또는 `::1`로 제한되고, `maxBodyBytes`의 기본값은 `16 MiB`이며 허용 범위는 `1–128 MiB`입니다):

| 명령 | 동작 |
| ---- | ---- |
| `omnitron --json infra ingress status` | 읽기 전용 상태 조회: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 읽기 전용 어드미션 검사(소유권, 예약 포트, 스키마, 인증서 SAN/키 일치 여부; `nativeConfigValidated: false` 보고) |
| `omnitron --json infra ingress validate <manifest>` | `current`를 변경하지 않는 불변 스테이징 + 실제 `nginx -t` 검증(`nativeConfigValidated: true`, `ownerRevision` 반환) |
| `omnitron --json infra ingress apply <manifest>` | 원자적 심볼릭 링크 게시 + 루프백 세대 확인 응답(`preparedOwnerRevision` 및 초기 레거시 `takeover` 지원) |
| `omnitron --json infra ingress remove <manifest>` | 다른 테넌트를 그대로 유지한 채 하나의 `(project, stack, app)` 소유자 제거 |
| `omnitron --json infra ingress restore <manifest>` | 다른 테넌트에 영향을 주지 않고 `expectedGeneration` + `expectedOwnerRevision`으로 가드된 상태에서 하나의 소유자를 `fromGeneration`으로 롤백 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 두 번째 테넌트가 참여하기 전에 초기 시퀀스 1 레거시 오리진 핸드오프 롤백 |
| `omnitron --json infra ingress recover` | 크래시 이후 중단된 게시 또는 인수(takeover) 저널 완료 또는 롤백 |

배포 중 다른 테넌트에 영향을 주지 않고 특정 테넌트만 유지보수 상태로 전환하려면 해당 테넌트의 도메인, TLS 및 `reservedPorts`를 유지한 채 locations를 `[{ "path": "/", "deny": 503 }]`으로 교체하세요(`503`, `Retry-After: 60`, `Cache-Control: no-store`를 응답합니다). 앱이 소유한 호스트 네트워크 오리진에서 처음 마이그레이션할 때는 첫 번째 `validate`/`apply` 실행 시 `takeover` 디스크립터(`containerId`, `containerName`, `expectedLabels`, 고정된 리프 DER `certificateSha256` 프로브)를 제공해야 하며, `stack start --infrastructure preserve --dry-run`은 검증된 이전 인스턴스(predecessor)를 `retainedIngress` 아래에 추적합니다. 이제 라우트가 철회된 후 전체 `stack stop`으로 원래 프로젝트 제거를 완료할 수 있으며, 이 과정에서 이후 서빙 세대, 활성 호스트 프록시 및 은퇴한 이전 인스턴스 ID를 검증하는 동시에 불완전한 중지 도중 자동 재생성을 차단합니다. 자세한 내용은 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md)를 참조하세요.

## 스토리지 루트 및 배치 예약 {#storage-roots-and-batch-reservations}

로컬 볼륨이나 MinIO 오브젝트 스토리지를 확장하는 장기 실행 작업은 여유 디스크 공간을 두고 경합하는 대신 컨트롤러가 소유한 SQLite 예약을 통해 용량을 조율할 수 있습니다. `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 명령을 사용하여 VM 이미지, 백킹 스토리지 및 스크래치 디렉터리의 인스턴스 로컬 파일시스템 식별자(`device` + `inode`)를 저장하세요(초기값은 `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, `OMNITRON_STORAGE_SCRATCH_ROOT`를 통해 시딩할 수 있으며 `SavedDaemonConfig.storageRoots`에 영속화되고 RPC 데몬 설정에는 절대 노출되지 않습니다). 가상 스토리지 루트가 구성된 관리형 마스터 데몬에서는 이 동일한 루트가 [컨트롤러 메트릭 여유 공간 보호](./observability.md#metric-persistence-and-confirmation)도 활성화합니다.

세 개의 공개 서브패스(subpath)가 공유 어드미션, 예산 및 신뢰할 수 있는 워커 연결 헬퍼를 제공합니다:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError` 및 타입
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — 공유 디바이스,
  마운트별 제한 및 VM/백킹/스크래치 루트 전반의 피크 증가량을 예약하고(`minio-data`의
  `2x` 증가량 반영), 최신 관측 결과(`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `reserveStorage`, `submitStorage`, `settleStorage`)를
  기준으로 각 배치를 제출하며, 컨트롤러 재시작 이후에도 미결 티켓을 유지합니다.
  `StorageBatch`에 `observedSettlement: true`를 전달하면
  `submitStorage`/`settleStorage` 시 정확한 깊은 티켓 동등성(`isDeepStrictEqual`),
  디스패치 전 **모든** 활성 보류(hold)의 전체 재검사(최신 관측이 실행되는 동안
  보류 상태가 변경된 경우 실패 처리), 그리고 용량을 해제하기 전 현재 소유자 및
  토폴로지와 일치하는 최신 쓰기 후 관측(`settleStorage({ ticket, outcome, snapshot })`)을
  요구합니다(레거시 컨트롤러가 반환된 리스(lease)에서 `observedSettlement: true`를
  생략하는 경우 `runStorageBatch`는 보호되지 않은 쓰기로 폴백하는 대신 제출되지 않은
  예약을 취소하고 `{ state: 'reconcile', batch }`를 반환합니다).
  `readStorageHeadroom(authority, policy, observation)`(선택적으로 네 번째
  `peak: StoragePeak` 인수 전달 가능)을 호출하면 인벤토리를 새로 고치거나 공간을
  예약하지 않고도 어드미션과 정확히 동일한 풀 예산 모델을 사용하여 수동적인 소유자
  검증 기준 여유 용량(`StorageHeadroom`) 또는 결합된 계획 피크 여유 용량
  (`StoragePeakHeadroom`, `requiredBytes`, `deficitBytes`, `fitsPeak` 포함)을
  계산합니다(`storageStatus({ ...scope, headroom: snapshotId })`는 소유자가 유지하는
  스냅샷과 라이브 보류 기준선에 대해 `StorageStatus.headroom`을 바인딩합니다).
  인스턴스 전환 간에 토폴로지 키를 검사하고 최신 실행 에포크(epoch)를 검증하려면
  `storageTopology(snapshot)` 및 `storageSuccessor(previous, successor)`를 사용하세요.
  버전이 지정된 배치는 `reserveStorage` 시 64자리 16진수 `jobVersion`과
  `withdrawalDigest`를 전송하고(`withdrawalDigest`가 설정된 경우
  `snapshot.readyDecline === true` 필요), 클레임/실행 또는 정산 전 `reserveStorage`와
  `submitStorage` 모두 이후에 `storageStatus`를 통해 `outstandingVersionDigest`,
  `withdrawalDigest` 및 `outstandingTopology`를 검증합니다. `withdrawalDigest`가
  설정된 경우 용량 거부(`insufficient` / `expired`를 포함한 `paused_capacity`),
  반환된 리스의 `observedSettlement: true` 누락 또는 디스패치 전 티켓 만료 시
  `declineReady`가 철회를 검증하고 리비전을 진행할 때까지 예약을 유지한 채
  `{ state: 'reconcile', batch }`를 반환합니다.
  런타임 재시작 준비, 롤백 보류 또는 백엔드 핸드오프 전에 `OmnitronDaemon`은
  `StorageAdmission.assertDrained()`를 호출하며, 미정산 스토리지 보류 또는 활성 거절
  가드(decline guard)가 남아 있는 동안에는 핸드오프를 거부합니다. 응답이 유실된 후에는
  다시 정산하거나 제출하기 전에 `OmnitronInfra.storageStatus`를 통해 조정을 수행하세요.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — 파일시스템별 여유
  예약량(전체 용량의 1/64, 1–8 GiB 범위로 클램프됨)과 MinIO 쓰기 여유 공간(알 수 없는
  크기 파트의 경우 하한 1% + 1 GiB, 알려진 크기 파트의 경우 `2x`)을 계산하며,
  복사본을 생성하기 전에 예약 검사에서 거부될 때 `omnitron --json backend install`이
  내보내는 `RuntimeCopyRefused`(`kind: 'runtime-copy-refused'`)를 제공합니다.
  Console **Containers → Check space**와 `omnitron doctor --volumes-only`도
  동일한 여유 기준을 읽습니다.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — 기존
  워커에 합류하거나 워커 익스포트 또는 설정에서 익스큐터를 탐색하지 않고, 신뢰할 수 있는
  소유자 프로세스 내부에서 **새로운** 전용 단일 인스턴스 설치형
  `BootstrapProcess`를 스폰하고 하나의 단일 클레임(single-claim)
  `StorageExecutor`를 설치된 Titan 인스턴스에 연결합니다. 엄격한 9개 키 옵션
  객체(원래 활성 엔트리로서의 `bootstrapPath`, `processName`, 릴리스 별칭이
  `defineSystem().name`과 다른 경우 선택적 `definitionName`, 정확한 `root`
  생성자, `entry.mode === 'bootstrap'`을 포함한 실시간 검증된
  `InstalledRuntimeContext`, 단일 클레임 `executor`, nullish가 아닌 `approval`,
  선택적 `recoveryId`, 그리고 모든 시작 경계에서 호출되는 `current()` 활성/리스 검사)를
  검증합니다. 대기(standby), `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, 다중 인스턴스 풀 또는 `afterCreate` 훅 누락은
  거부합니다. `afterCreate(app, ModuleClass)` 전에
  `executor.prepareAttachment(app, root, approval, recoveryId)`를 실행하며,
  `finally`에서 항상 `cancel()`을 호출하고 `{ staged: true }`인 경우
  `attached`를 대기하며, `attached === true`가 확인된 경우에만 익스큐터를 열린 상태로
  유지하고, 거부, 실패 또는 `shutdown()` 시 멱등적인 단일 종료(single-close) 정리를
  보장합니다.

### 신뢰할 수 있는 스토리지 작업과 제한된 로컬 저널 {#trusted-storage-jobs}

워커 크래시 상황에서도 중복 실행하거나 예약된 용량을 조기에 해제하지 않고 유지되어야 하는 신뢰할 수 있는 스케줄러의 경우, `openStorageJournal`을 `bindStorageJob`과 함께 사용합니다(자세한 내용은 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)를 참조하세요):

- **정책 고정(`StorageJobPolicy`) 및 커버리지 사전 점검(`doctor --storage-job`)**:
  `project`, `stack`, `job`, `expectedOwner`, 최대 `32`개의 고유한 `(service, role)` 대상(`role`은 `'postgres-data' | 'postgres-wal' | 'minio-data'` 중 하나, 64자리 16진수 `containerId`, `startedAt`, 절대 경로 `mount`, 양수 `maxBytes`) 및 선택적 `maxScratchBytes`를 고정합니다. 모든 `'postgres-data'` 고정에는 동일한 `service`에 대해 일치하는 `'postgres-wal'` 고정이 필요하며, 그 반대도 마찬가지입니다. `omnitron --json doctor --storage-job <policy.json>`(`<= 128 KiB`, 호출자 소유, 링크 또는 그룹/전체 쓰기 권한 없음, `--compare-volumes`와 상호 배타적)을 실행하면 공간을 예약하거나 쓰기를 전송하지 않고 단일 `OmnitronInfra.observeStorage()` 호출을 기준으로 정책 커버리지를 검증할 수 있습니다(1부터 시작하는 대상 순번을 포함한 `data.jobCoverage`, `'scratch'`, `writeVerified: false`, 커버리지가 불완전할 경우 `infra.storage-job` 발견 항목 반환).
- **런타임 및 파일시스템 불변 조건(`openStorageJournal`)**: `node:sqlite`를 지연 로드하며 **POSIX + `enableDefensive` 및 `StatementSync.prototype.iterate`를 지원하는 `node:sqlite`**가 필요합니다(테스트 기준: **Node.js 24.13.0**). 저널 경로는 `process.getuid()`가 소유한 `0700` 디렉터리 내부의 심볼릭 링크가 없는 정규(canonical) 경로여야 하며, `0600` 단일 링크 파일(`umask 077` 권장)과 SQLite 외부에 저장된 고정 32바이트 `integrityKey`(`close()` 시 0으로 초기화됨)가 있어야 합니다. 프로비저닝 중 **한 번만** `create: true`를 전달하고 일반 시작 시에는 생략합니다. 모든 메타데이터와 슬롯별 레코드는 고정 너비로 패딩되고 HMAC-SHA256으로 봉인되므로, 최종(terminal) 업데이트가 발생해도 용량 한도에서 데이터베이스 크기가 커지지 않으며 디스크에 평문 비즈니스 ID, 소유자, 마운트 또는 해시가 나타나지 않습니다.
- **제한된 용량(`StorageJournalFullError`)**: `maxEntries`의 기본값은 전체 수명 주기 동안 `1024`개의 ID(정산 및 롤백된 항목 포함)입니다. `store.capacity()`는 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`를 보고합니다. `maxEntries = 1024`일 때 `maxDatabaseBytes`는 `8.25 MiB`(`(maxEntries + 32) * 8192`), `settlementReserveBytes`는 `17.5 MiB`(`2 * maxDatabaseBytes + 1 MiB`), `quotaBytes`는 `25.75 MiB`입니다. ID 예산이나 파일시스템 할당량을 소진하면 `StorageJournalFullError`(`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`)가 발생합니다.
- **실행, 철회 및 펜스 복구(fenced recovery)**: 이전에 본 적 없는 인가된 작업에 대해서만 `store.approve(approval)`를 호출하고, 반환된 `StorageJobKey`를 영속화한 다음 `jobs.run(key.id)`를 실행합니다. `run(id)`는 `observedSettlement: true`를 사용하며, 실행 전에 현재 소유자, 영속화된 작업 버전, 철회 증명 및 스토리지 토폴로지를 검증하고, 불확실한 결과가 발생하면 `{ state: 'reconcile', batch }`를 반환합니다. 재시작 후에는 `create: true` 없이 저널을 다시 열고, `store.matchesApproval(reconstructed, savedKey)`를 검증한 다음 `jobs.reconcile(savedKey.id)`를 호출합니다. `reconcile`은 새 작업을 예약, 제출 또는 실행하지 않으며 `approve()`도 절대 호출하지 않습니다.
  - **`StorageApproval.evidence` 및 읽기 전용 의무/클레임 조회**: 선택적 `evidence: { proofSha256, review }`(둘 다 소문자 64자리 16진수 SHA-256)를 첨부하여 승인을 스키마 `'storage-job/2'`에 바인딩합니다(`+192` 예약 슬롯 바이트, `matchesApproval`에서 정확히 일치해야 함; 레거시 승인은 `'storage-job/1'`로 유지). 발행, 클레임, 제출 또는 정산 없이 미해결 상태의 증빙된 `StorageObligation`(만료되었지만 아직 처리되지 않은 예약 포함)을 검사하려면 `store.readObligation(id, authority)`(`authority`: `storageStatus` + `observeStorage`)를 사용하고, 소유자가 티켓을 닫은 후에도 로컬 `{ deadlineMs, dispatched }` 스냅샷을 확인하려면 `store.readClaim(key, approval)`을 사용합니다(만료로 인해 클레임이 지워지지는 않으며, 두 값 모두 애플리케이션 커밋을 증명하지는 않습니다).
  - **승인 전 거부 가드(`OmnitronInfra.guardStorageDecline` 및 `TrustedJournal.declineUnapproved`):** `approve()`가 커밋되기 전에 후보를 거부할 때는 `guardStorageDecline`(`attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology` 및 SHA-256 `guardBinding`에 바인딩된 `StorageDeclineGuard`)을 통해 지속성 있는 네임스페이스 배제를 획득하여 `result: 'declined-unapproved' | 'approval-won'` 및 `receiptDigest`로 해제될 때까지(또는 `recovery: { successor, fenceDigest }`에 따라 회수될 때까지) `reserve`, `submit`, `declineReady` 및 소유자 핸드오프를 차단합니다. 로컬 저널에서는 `store.unapprovedKey(input)`, `store.declineUnapproved(input)`(`approve()`와 원자적으로 경합하도록 동일한 저널 슬롯에 최종 상태 `'storage-job/declined-unapproved/1'`을 기록) 및 `store.readUnapprovedDecline(input)`이 응답 유실 상황에서도 승인 전 거부를 기록하고 확인합니다.
  - **`store.declineReady(options: StorageDeclineOptions)`**: 클레임되지 않은 `'ready'` 항목을 `'withdrawn'`(`StorageJobEntry['state']`)으로 원자적으로 전환하고, `storageStatus({ ...scope, declineId })`(`declineCheck: { id, released, sampledAfterMs }`)를 확인하며, 철회 관측의 `measuredAt`이 `sampledAfterMs`(소유자 시계 기준)보다 엄격하게 큰 것을 요구합니다. 또한 `release?: Readonly<StorageDeclineRelease>`를 통해 이전의 `approval-won` 가드를 바인딩하고 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`을 제출하며, 컨트롤러가 애플리케이션 영수증 없이 `revision + 1`에 `declined`를 기록했음을 확인한 후에만 `true`를 반환합니다(`StorageJobJournal.withdrawalDigest?`가 증명 다이제스트를 제공). 확인 응답(acknowledgement)이 누락되면 의무는 열린 상태로 유지됩니다.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: 예기치 않은 소유자 손실 이후, 엄격하게 더 새로운 `successor` 실행 권한(더 높은 에포크와 동일한 루트 정책 다이제스트) 아래에서 커밋, 만료, 제출 및 버전 지정이 입증된 작업에 대해 수행하는 긴급 단일 시도 정산입니다. `StorageRecovery`(`outcome: 'committed'`, `successor`, 64자리 16진수 `fenceDigest`)를 반환하는 `readFence(key)`, `successor` 아래에서 티켓 만료 후 두 번의 새로운 관측, 변경되지 않은 스토리지 토폴로지가 필요하며 원장에 지속적인 `minimumEpoch` 하한을 기록합니다.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## 보존된 인프라 바인딩 {#retained-infrastructure-bindings}

레거시 호스트 소유 인프라(`postgres`, `minio`, `nominatim`)에서 스택을 마이그레이션할 때, `OmnitronRetainedBindings`(`omnitron retained-bindings`)는 양방향 Ed25519 + X25519 ECDH-ES/A256GCM 봉인을 사용하는 명시적 수탁(custodian) 프로토콜로 로컬 Unix 소켓을 통해 실행됩니다:

| 명령어 | 효과 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 양방향 봉인을 위한 수탁자(custodian) 공개 키 ID 출력 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 정확한 선언 다이제스트와 대조하여 검토된 레거시 바인딩 티켓 승인 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 승인된 바인딩 캡슐을 봉인하거나 새 출력 파일에 적용 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 이전에 승인된 바인딩 티켓 취소 |

## CLI 인터페이스 {#cli-surface}

| 명령어 | 효과 |
| ------- | ------ |
| `omnitron infra up` | 모든 인프라 프로비저닝 |
| `omnitron infra down` | 관측된 Docker ID를 기준으로 소유한 독립형 컨테이너를 중지하고 제거합니다. 볼륨은 보존됩니다. 레거시 `--volumes` 플래그는 오류를 반환합니다. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 로컬 호스트 인벤토리 또는 선택한 스택의 관측된 컨테이너 및 설정 확인 |
| `omnitron infra logs [service] [-f] [-n N]` | 컨테이너 로그 실시간 추적(tail) |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 로컬 스택의 PostgreSQL 셸을 열거나 SQL을 한 번 실행합니다. 이 명령은 클라이언트의 종료 상태를 반환합니다. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 로컬 스택의 Redis 셸을 열거나 선택한 데이터베이스에서 Redis 명령을 실행합니다. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 등록된 스택에 대한 마이그레이션을 검토, 실행 또는 검사하거나(`--release --ledger`로 준비된 로컬 릴리스 마이그레이션 포함) 독립형 워크스페이스 마이그레이션 스크립트를 종속성 순서대로 실행합니다. [데이터베이스 마이그레이션](./migrations.md#preview-and-diagnosis)을 참조하세요. |
| `omnitron infra reset --yes` | 소유한 독립형 컨테이너를 다시 생성하고 기존 볼륨을 재사용합니다. |

한 호스트에 여러 스택이 동일한 서비스를 실행 중인 경우, 소유 스택을 명시적으로 선택하세요. CLI는 프로젝트 및 스택 레이블을 일치시켜 ID로 검사된 컨테이너를 엽니다. 지정된 범위의 애플리케이션 데이터베이스가 없으면 명령이 오류와 함께 종료됩니다. 원격 스택의 경우 해당 노드에서 터미널을 열어 명령을 실행하세요.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 전체 레퍼런스: [CLI / 인프라](./cli.md#infrastructure).

## 장애 유형 {#failure-modes}

| 증상 | 원인 | 해결 방법 |
| ------- | ----- | --- |
| 앱이 "waiting for infrastructure" 상태에서 멈춤 | 필수 서비스가 비정상이거나 시간 초과됨 | `omnitron infra status`로 확인 후 `startupTimeout` 값을 늘림 |
| `omnitron infra up` 실행 시 포트 충돌 보고 | 두 스택이 동일한 포트를 두고 경합 중 | 스택 설정에서 `portOffsets` 사용 |
| 조정자(reconciler)가 컨테이너를 계속 다시 생성함 | 이미지가 변경되었으나 캐시가 오래됨 | `docker pull` 또는 `omnitron infra reset` 실행 |
| 앱에 유령(phantom) 환경 변수가 남아 있음 | 이전 서비스 선언이 정리되지 않음 | 유령 정리 작업(phantom janitor)이 자동으로 처리하므로 보존 기간 이후 다시 실행 |
| 상태 점검은 통과했지만 앱이 연결할 수 없음 | 네트워크 방화벽 또는 Docker 네트워크 불일치 | 컨테이너가 올바른 네트워크에 있는지 확인하고 `omnitron infra logs <service>` 점검 |

## 안티패턴 {#anti-patterns}

- **앱 코드에 `DATABASE_URL`을 하드코딩하기.** 이 하위 시스템의 핵심 목적 자체가 이를 주입하는 것입니다. `process.env.DATABASE_URL`을 읽도록 하세요.
- **필수 서비스에서 `critical: true`를 생략하기.** 이 설정이 없으면 데이터베이스가 준비되기 전에 앱이 시작되어 심각한 크래시가 발생합니다. 기본값이 `true`이므로 그대로 두세요.
- **DB 오프셋 없이 dev와 staging 간에 `redis` 인스턴스 공유하기.** 키스페이스(keyspace)가 충돌합니다. `portOffsets`와 `redisDbOffset`을 사용하세요.
- **데이터베이스를 비우기 위해 컨테이너 재설정(reset) 사용하기.** 재설정은 이름 있는 볼륨(named volume)을 유지합니다. 내용을 변경하려면 데이터베이스 자체의 검토된 유지보수 절차를 사용하세요.
- **환경 변수 템플릿에 시크릿을 리터럴로 직접 삽입하기.** `${secret:X}` 템플릿을 사용하면 데몬이 주입 시점에 복호화합니다.
- **리졸버(resolver)를 우회해 Docker Compose를 수동으로 작성하기.** `omnitron.config.ts`와의 괴리로 인해 조정자 스래싱(reconciler thrashing)이 발생합니다.

## 프로비저닝 전 준비 상태 확인 {#readiness-before-provisioning}

환경을 시작하기 전에 `omnitron stack diagnose <project> <stack>` 또는 **Stacks → Diagnose**를 사용하세요. 이는 애플리케이션 훅의 드라이런(dry-run) 실행이 아니라 관측 작업입니다. 포트를 예약하거나 새 소유자를 등록하지 않고, 프로비저닝과 동일한 리졸버를 사용하여 로컬 인프라 계획을 해석합니다.

자동으로 추론된 데이터베이스 및 버킷 요구 사항은 명시적인 포트나 자격 증명 재정의(override)가 있더라도 유지됩니다. 동일한 컨테이너에 대해 상충하는 선언이 있으면 첫 번째 애플리케이션의 사양을 조용히 선택하는 대신 계획을 거부합니다. 잘못된 서비스 프리셋은 다른 레거시 계획으로 폴백하지 않고 해석에 실패합니다. 커버리지에 대해서는 [Console 준비 상태 보고서](./console.md#stacks)를, 자동화에 대해서는 [CLI 종료 코드](./cli.md#stack-management)를 참조하세요.

## 참고 항목 {#see-also}

- [구성](./configuration.md) — `infrastructure: { ... }`가 정의되는 위치
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronInfra` 메서드
- [아키텍처](./architecture.md#infrastructure-subsystem) — 시스템 내 위치와 구조
