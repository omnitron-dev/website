---
sidebar_position: 8
id: "ko/omnitron/infrastructure"
slug: "/ko/docs/omnitron/infrastructure"
title: "인프라"
description: "Postgres / Redis / S3 / 커스텀 컨테이너의 선언적 프로비저닝."
locale: "ko"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# 인프라 {#infrastructure}

Omnitron은 인프라를 **앱의 선언적 의존성**으로 취급합니다. 앱은 자신이 필요로 하는 것(Postgres 데이터베이스, Redis 인스턴스, 커스텀 블록체인 데몬 등 무엇이든)을 선언합니다. 소유 스택은 누락된 서비스를 프로비저닝하고, 연결 매개변수를 확인한 뒤, 앱 시작 시 이를 주입합니다. 노드 할당이나 외부에서 관리되는 스택은 해당 서비스의 또 다른 복사본을 프로비저닝하지 않고 명시적인 연결 설정을 사용합니다.

배치와 바인딩을 검사하려면 [토폴로지 워크스페이스](./topology.md)를 사용하세요. 노드 간 복구, 리소스 인식 배치, 데이터 복구는 [컨트롤 플레인 설계](./resilient-control-plane.md)를 따릅니다. 컨테이너를 프로비저닝하는 것만으로는 이러한 보장이 구현되지 않습니다.

`apps/omnitron/src/infrastructure/` 기준으로 검증됨:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 오케스트레이터 서비스
- `service-resolver.ts` — 스택별로 적절한 프로바이더 선택
- `container-runtime.ts` — Docker 프로바이더
- `stack-infra-manager.ts` — 스택별 수명 주기
- `server-registry.ts` — 베어메탈 연결 레지스트리
- `config-normalizer.ts` — 스키마 검증
- `host-ingress.service.ts` — 공유 호스트 인그레스 수명 주기
- `host-ingress-config.ts` — 호스트 게이트웨이 구성
- `infrastructure-gate.ts` — 준비 상태 배리어(의존성이 정상 상태가 될 때까지 앱 시작 차단)
- `phantom-endpoint-janitor.ts` — 유효하지 않은 리졸루션 정리
- `presets/` — 내장 프리셋(postgres, redis, minio, openresty, tor)
- `runtime/` — 프로바이더 런타임 계약
- `types.ts` — 공개 타입
:::

## 선언의 두 가지 계층 {#two-layers-of-declaration}

| 계층 | 선언 내용 | 위치 |
| ----- | ---------------- | ----- |
| **에코시스템** | 전체 프로젝트에 존재하는 서비스 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **앱** | 이 특정 앱이 필요로 하는 항목 | `config/default.json` → `omnitron: { ... }` |

에코시스템 계층은 "포트 5432에서 이 데이터베이스들과 함께 Postgres를 실행합니다"라고 선언하고, 앱 계층은 "이 환경 변수들과 함께 `main` 데이터베이스에 접근해야 합니다"라고 선언합니다. 리졸버가 이 둘을 연결합니다.

## 인프라 소유권 {#infrastructure-ownership}

의존성 탐색은 애플리케이션에 무엇이 필요한지 알려주지만, 모든 노드에 해당 의존성을 프로비저닝하거나 마이그레이션을 실행할 권한을 부여하지는 않습니다. 스택의 `infrastructureOwnership`이 그 책임을 선언합니다:

| 모드 | 책임 |
| --- | --- |
| `stack` (기본값) | 스택이 탐색된 요구 사항과 인프라 선언을 병합하고, 서비스를 프로비저닝하며, 마이그레이션을 소유합니다 |
| `controller` | 생성된 로컬 노드 할당이 컨트롤러가 제공한 연결 설정을 사용하여 애플리케이션을 시작합니다. `managedOrigin`이 원본 프로젝트/스택을 식별합니다 |
| `external` | 스택이 명시적으로 구성된 기존 서비스에 대해 애플리케이션을 시작합니다. 외부 운영자가 프로비저닝과 마이그레이션을 소유합니다 |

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

컨트롤러는 원본 스택의 인프라에 대한 책임을 유지합니다. 해당 노드 할당을 재시작하더라도 애플리케이션 요구 사항을 새로운 `sample/deployed` 컨테이너로 재해석하거나, 기본 데이터베이스/Redis 엔드포인트로 대체하거나, 마이그레이션을 다시 실행해서는 안 됩니다. 생성된 할당은 확인된 애플리케이션 구성과 명시적 원본 바인딩을 유지합니다. 이는 Omnitron의 프로비저닝 및 마이그레이션 단계에 적용되며, 애플리케이션이 소유한 시작 훅은 여전히 애플리케이션 자체 구성을 따르므로 동일한 소유권 정책을 준수해야 합니다.

비소유(non-owning) 모드는 컨트롤러의 원격/클러스터 스택이 아니라 로컬 애플리케이션 할당에만 적용됩니다. 이 모드에서는 스택 수준의 인프라 선언과 `serviceOverrides`를 거부하고, 다른 스택에 속한 에코시스템 기본값을 무시하므로 애플리케이션 연결을 명시적으로 제공해야 합니다. 일부 의존성만 외부 서비스인 경우, 소유 스택에서도 서비스별 외부 오버라이드를 사용할 수 있습니다. 소유권 진단은 이러한 경우를 사용할 수 없는 Docker 데몬과 구분합니다. 외부 서비스의 준비 상태는 적절한 점검을 통해 엔드포인트 도달 가능성, 자격 증명, 스키마가 검증될 때까지 **알 수 없음(unknown)** 상태로 유지되며, 프로비저닝을 건너뛰는 것만으로는 데이터베이스가 준비되었다는 증거가 되지 않습니다.

소유권 새로 고침은 스택이 비소유 상태가 될 때 더 이상 사용되지 않는 인프로세스 모니터를 해제할 수 있습니다. 이때 컨테이너를 중지하거나 제거하지 않으며, 볼륨을 변경하거나 마이그레이션을 실행하지도 않습니다. `managedOrigin`이 있지만 명시적 소유권 모드가 없는 레거시 할당은 마이그레이션될 때까지 fail-closed로 동작합니다. 바인딩되지 않은 이전 버전의 생성된 구성은 이름만으로 식별할 수 없으므로 감사된(audited) 원본 바인딩과 호환되는 런타임이 필요합니다. 새 생성기는 실행 중인 노드를 소급하여 수정하지 않습니다.

`--keep-infrastructure` 옵션을 사용한 유지보수 중지는 지속적인 보존 정책도 함께 유지합니다. 검토를 거친 보존 시작은 프로비저닝을 수행하거나 설정 및 마이그레이션을 다시 실행하지 않고 기존 네이티브 리소스를 다시 확인합니다. 일반 시작 및 자동 시작은 이 정책을 우회할 수 없습니다. 유지된 릴리스를 재개할 때는 [보존 시작 검토](./cli.md#restart-with-preserved-infrastructure)를 따르고, 해당 변경 사항이 의도된 경우에만 별도로 검토된 조정을 선택하세요.

## 준비 상태에 필수 서비스 설정 포함 {#readiness-includes-required-service-setup}

실행 중인 컨테이너, 성공한 네이티브 헬스 프로브, 그리고 완료된 서비스 설정은 서로 별개의 사실입니다. Omnitron은 이 세 가지를 모두 유지합니다. `postProvision`이 있는 프리셋은 인프라가 준비 상태가 되기 전에 성공적으로 완료되어야 합니다. PostgreSQL 데이터베이스 생성 및 필수 확장 기능, 그리고 익명 접근이 비활성화된 MinIO 버킷 생성은 필수 설정입니다. 부분적인 성공만으로는 스택이 준비 상태를 보고할 수 없으며, 진단을 통해 실패한 선언을 식별합니다.

설정 상태와 원인을 확인하려면 `omnitron infra status --stack <project>/<stack>` 또는 `omnitron stack status <project> <stack>`을 사용하세요. Console에서도 Containers와 stack infrastructure에 동일한 근거가 표시됩니다. Docker 헬스 열은 네이티브 프로브 결과를 그대로 유지하므로, 설정이 실패한 상태에서도 옆에 `healthy`가 표시될 수 있습니다. `pending`은 설정이 아직 완료되지 않았음을 의미하고, `ready`는 관찰된 컨테이너 세대에 대한 완료를 확인하며, `failed`에는 실패 원인이 포함됩니다. 설정 관찰이 누락된 상태는 **검증되지 않음(not verified)**으로 간주되며, 이전 버전의 데몬이나 네이티브 전용 목록만으로는 설정이 성공했음을 증명할 수 없습니다. 로컬 데몬을 사용할 수 없는 경우, 범위가 지정되지 않은 `infra status`는 네이티브 전용 데이터로 레이블을 지정합니다.

`--stack`을 지정하지 않으면 인벤토리는 이 머신을 대상으로 합니다. `--stack example/dev`를 지정하면 컨트롤러가 공개 프로젝트와 스택을 확인한 뒤, 등록된 소유권 레이블을 기준으로 로컬 컨테이너를 선택합니다. 원격 또는 클러스터 스택의 경우 응답은 해당 노드들에서 가져옵니다. 서비스를 0개로 보고한 노드는 인벤토리를 보고하지 않은 노드와 구분하여 식별됩니다. 노드별 커버리지가 불완전하면 0이 아닌 종료 코드를 반환하며, 응답한 노드의 행은 유지합니다. 컨트롤러가 요청된 스택을 확인할 수 없으면 명령은 실패를 보고합니다.

실패한 설정은 네이티브 헬스가 허용하는 범위 내에서 제한된 백오프로 재시도됩니다. 이는 달리 정상 상태인 컨테이너를 재시작하지 않습니다. 새 컨테이너 ID, 재시작 시간 또는 변경된 설정 선언은 이전 확인 결과를 무효화합니다. 백엔드 핸드오프는 관찰 결과를 유지하며, 네이티브 폴링이 실패한 설정 상태를 지울 수 없습니다. 이전 버전의 백엔드는 롤백 후 이러한 새로운 설정 진단을 강제하지 않습니다.

커스텀 프리셋 훅은 멱등성을 가져야 하며, 필수 단계가 실패하면 예외를 발생시켜야 합니다. PostgreSQL 확장 기능은 선택한 이미지에 존재해야 합니다. MinIO 설정 재시도는 이전 구성으로 생성된 버킷에 대해서도 `anonymous=none`을 복원합니다. 설정 오류는 Titan 진단을 사용하며, 텍스트 길이를 제한하기 전에 알려진 서비스 자격 증명을 마스킹합니다. 인프라 준비 상태 결과는 애플리케이션 스키마 마이그레이션, 외부 서비스 또는 엔드투엔드 애플리케이션 상태를 증명하지 않으며, 이러한 항목에는 별도의 점검이 있습니다.

네이티브 회귀 점검 `node test/runtime/preset-readiness.mjs dist`(빌드 후 `apps/omnitron`에서 실행)를 실행하려면 캐시된 PostgreSQL 및 MinIO 프리셋 이미지가 필요합니다. 이 점검은 네트워크나 게시된 포트가 없고 CPU/메모리가 제한되며 메모리 기반 데이터를 사용하는 비공개 컨테이너만 생성한 뒤, 완료 후 해당 컨테이너만 정확히 제거합니다.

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

항목별로 두 가지 형식을 지원합니다:

- **프리셋 축약형** — `{ preset: 'postgres', config?: {...} }`. 프리셋 레지스트리가 전체 `IServiceRequirement`로 확장합니다.
- **전체 요구 사항** — 커스텀 서비스를 위한 직접 `IServiceRequirement` 객체입니다.

### 내장 프리셋 {#built-in-presets}

| 프리셋 | 유형 | 기본 포트 | 비고 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 확장 기능, 데이터베이스, 버전 구성 가능 |
| `redis` | cache | `6379` | maxmemory 정책 구성 가능 |
| `minio` | storage | `9000` (API), `9001` (console) | 버킷, 할당량, public/private 설정 |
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

각 앱의 `config/default.json`에서 다음과 같이 설정합니다:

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

리졸버가 이를 에코시스템 수준의 선언과 병합하여 앱별 환경 변수 주입 값을 생성합니다.

### 축약 불리언 {#shorthand-booleans}

| 선언 | 효과 |
| ----------- | ------ |
| `"database": true` | 공유 Postgres에 이 앱용 데이터베이스를 자동 생성하고, `DATABASE_URL`을 주입합니다 |
| `"database": { "dialect": "mysql" }` | 방언 힌트(프리셋 아키텍처는 대안을 지원하지만, 현재 기본 제공되는 것은 `postgres`뿐입니다) |
| `"redis": true` | 공유 Redis 컨테이너에서 Redis DB 인덱스를 자동 할당하고, `REDIS_URL`을 주입합니다 |
| `"s3": true` | 공유 MinIO의 기본 버킷(`image` / `docker.image`로 고정하지 않은 경우 함께 제공되는 MinIO Dockerfile로 빌드) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 할당량이 지정된 이름 있는 버킷 |

`database.dedicated`와 `redis.dedicated`는 향후 호환성을 위해 TypeScript 인터페이스에 존재하지만 리졸버에서 **읽지 않습니다**. 스택의 모든 앱은 하나의 PostgreSQL 컨테이너(별도 데이터베이스)와 하나의 Redis 컨테이너(별도 DB 인덱스)를 공유합니다. 앱에 격리된 서버가 필요한 경우 별도의 스택이나 명시적인 `serviceOverrides.external` 호스트를 사용하세요.

### 커스텀 인프라 {#custom-infrastructure}

프리셋 이외의 인프라가 필요한 앱의 경우, `infrastructure: { <name>: {...} }` 아래에 전체 `IServiceRequirement`를 선언하세요.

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

| 템플릿 | 확인 결과 |
| -------- | ----------- |
| `${host}` | 프로비저너가 확인한 호스트 이름 / IP |
| `${port:<name>}` | 지정된 포트 이름에 대해 확인된 포트 |
| `${secret:<name>}` | 런타임에 복호화된 시크릿 값 |

예제:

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

앱은 시작 시 리터럴 값으로 `SEARCH_URL=http://localhost:9200`과 `SEARCH_API_KEY=<decrypted value>`를 전달받습니다.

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

스택 수준에서 또는 환경 변수를 통해 `networkMode`를 설정하면 리졸버가 일치하는 변형을 선택합니다. 스택 오버라이드가 이미 기본 `networkMode`를 선언한 서비스의 `networkMode`를 전환하는 경우, 활성 프로비저너(`docker` 또는 `bareMetal`)에 대해 선언된 변형이 필요하며, 기본 블록에 있는 모든 명령 또는 템플릿 필드(Docker의 경우 `command`/`entrypoint`, 베어메탈의 경우 `unitTemplate`/`configTemplate`/`installCommand`)는 원래 네트워크의 명령을 암묵적으로 상속하는 대신 변형이나 오버라이드에서 명시적으로 제공되어야 합니다.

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

**인프라 게이트**(`infrastructure-gate.ts`)는 모든 `critical: true` 서비스가 정상 상태가 될 때까지 앱 시작을 차단합니다. 비필수 서비스는 최선 노력(best-effort) 방식으로 처리됩니다.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 프로비저닝을 비활성화하고 기존 서버를 가리키도록 지정합니다.
- `docker: { ... }` — Docker 구성을 오버라이드합니다.
- `bareMetal: { ... }` — 베어메탈 구성을 오버라이드합니다.
- `startupTimeout?: number` — 시작 준비 완료 제한 시간(ms)을 오버라이드합니다.
- `critical?: true` — 이 스택에서 선택적 서비스를 필수 서비스로 승격합니다. 앱 범위 오버라이드(`app/service`)는 공유된 `critical: true`를 완화할 수 없습니다.
- `internalProbeAuth?: 'basic' | 'digest'` — `/run/probe/health.netrc`에 마운트된 전용 읽기 전용 `probe-netrc` 볼륨을 사용하여 [제한된 JSON-RPC 헬스 프로브](#bounded-jsonrpc-probes)를 강제합니다(`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, 인라인 `jsonrpc.auth` 없음). 앱 범위 오버라이드는 공유된 `internalProbeAuth`를 변경할 수 없습니다.
- `disabled: true` — 이 스택에서 해당 서비스를 완전히 건너뜁니다.

오버라이드는 `<appName>/<serviceName>` 키를 사용하여 앱 범위로 지정할 수도 있습니다:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 프로바이더 {#docker-provider}

Docker는 `dev` / `test` 스택의 기본값입니다. 이 프로바이더는 다음 작업을 수행합니다:

1. 이미지를 가져옵니다(로컬에 없는 경우).
2. 컨테이너 네트워크가 없으면 생성합니다.
3. 선언된 포트 / 볼륨 / 환경 변수로 컨테이너를 시작합니다.
4. 정상 상태(healthy)가 되거나 `startupTimeout`에 도달할 때까지 Docker의 헬스체크를 폴링합니다.
5. 리졸버에 `ContainerState`를 보고합니다.

컨테이너 수명 주기는 조정(reconcile)됩니다. 프로바이더는 선언된 서비스가 실행 중인 컨테이너와 일치하는지 주기적으로 확인합니다. 구성에서 벗어난 컨테이너는 재시작되고, 고아 상태가 된 컨테이너는 제거됩니다.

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

참고로 `volumes`는 배열이 아니라 **맵**(`name → path | spec`)이며, 컨테이너 환경 변수는 `env`가 아니라 `environment`입니다. `privileged` / `capabilities` 필드는 없습니다.

#### 격리된 내부 서비스 그룹 {#isolated-internal-service-groups}

`docker.network: { name: '<group>', internal: true }`를 설정하면 서비스가 소유권 레이블(`omnitron.network-group`, `omnitron.network-id`)이 지정된 `omni-internal-<sha256([project, stack, group])>` 이름의 스택 로컬 격리 Docker 브리지에 참여하게 됩니다. 일반 네트워크와 축약된 Docker 네트워크 ID는 내부 그룹 참여가 거부됩니다. 내부 서비스는 엄격한 보안 강화를 적용합니다:

- **무인 재시작 및 권한 상승 금지:** `restart`의 기본값은 `'no'`이며 `'no'`만 허용됩니다(보존된 exit-255 무인 재시작도 비활성화됨). `critical`은 `false`일 수 없으며, `extraHosts`, `docker.sock` 마운트, 호스트 네임스페이스 및 권한 상승은 금지되고, 게시된 리스너는 루프백 전용(`127.0.0.1`)입니다.
- **명시적 포트 게시(`publishPorts`):** 루프백 리스너를 중복되지 않는 비어 있지 않은 명명된 포트 목록으로 제한합니다. 애플리케이션 환경 변수 템플릿 `${port:<name>}`은 게시된 포트만 참조할 수 있으며, 컨테이너 헬스 체크는 계속 내부 컨테이너 포트를 사용하고, 앱 범위 오버라이드는 공유 `publishPorts` 목록을 제거하거나 확장할 수 없습니다.
- **Rootless 비공개 볼륨 고정:** 새 명명된 볼륨은 비어 있는 `_data` 디렉터리로부터 로컬 rootless Docker 엔진(`name=rootless`)에만 할당되며, `omnitron.volume-owner`, 새로운 UUIDv4 `omnitron.volume-creation`, 그리고 검증된 이전 버전 재생성 간에만 전달되는 SHA-256 `omnitron.internal-volumes` 영수증을 기록합니다.
- **워커 관측:** 컨트롤러는 `managedServiceGroups`를 노드 할당에 전파하고, 실행 전에 컨테이너, 프로세스 및 엔드포인트 식별자를 고정하며, 해당 앱의 감독 대상 프로세스를 `critical: true`로 강제하고, `RUNTIME_CONTEXT.observeInternalGroup(group)`을 노출합니다(모든 워커와 해당 실행 릴리스가 온라인 상태로 확인된 경우에만 `workersReady: true` 반환). 자세한 내용은 [오케스트레이터 — 내부 서비스 관측](./orchestrator.md#internal-service-group-observation)을 참조하세요.

### 컨테이너 리소스 제한 {#container-resource-limits}

`docker.resources`는 동일한 할당자를 통해 서비스 컨테이너와 Docker 애플리케이션에 적용됩니다:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

메모리 크기는 Docker의 이진 단위를 사용합니다. 양수 RAM 제한 또는 예약(reservation)은 최소 6 MiB 이상이어야 하며, 예약은 0이 아닌 하드 제한을 초과할 수 없습니다. 예약은 하드 상한이 아닌 소프트 목표치입니다. 메모리 또는 CPU가 0이면 해당 제한이 제거되며 스왑을 구성하지 않습니다. CPU 값은 유한하고 음수가 아니며 나노 CPU 단위로 정확히 표현 가능해야 합니다. 공유 메모리 크기가 0이면 Docker의 기본값이 선택됩니다. 최상위 `docker.shmSize`가 존재하면 `docker.resources.shmSize`를 오버라이드합니다.

검증은 네트워크, 볼륨 또는 컨테이너를 생성하기 전에 실행됩니다. 생성 후 Omnitron은 CPU 할당량 오버라이드를 포함하여 실제 Docker `HostConfig`를 확인합니다. 원하는 사양 레이블(desired-spec label)만으로는 제한이 실제로 적용되었다는 증거가 되지 않습니다. 동일한 관측 결과가 인프라 조정(reconciliation)과 핸드오프 채택 과정에도 사용됩니다.

**기존 배포:** 이전 버전에서는 리소스 선언을 Docker에 전달하지 않고 유지할 수 있었습니다. 이제 조정(reconciliation) 과정은 상태 저장(stateful) 서비스를 포함하여 이러한 컨테이너가 재생성이 필요함을 보고합니다. 유지보수 기간 전에 계획, 명명된 볼륨, 이미지 고정(pin) 및 실제 제한을 점검하세요. 백엔드 핸드오프는 일치하지 않는 인프라를 조용히 수락하는 대신 거부해야 하며, 재생성이 필요한 경우 교체된 컨테이너 ID가 예상됩니다. 기존 명명된 볼륨은 재사용되지만, 컨테이너 교체로 인해 서비스가 일시 중단됩니다.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

명명된 볼륨은 필요할 때 생성되며 컨테이너 재시작 후에도 유지됩니다. 바인드 마운트는 호스트 경로를 그대로 읽습니다.

## 베어메탈 프로바이더 {#bare-metal-provider}

`prod` 스택(또는 Docker를 사용하지 않으려는 모든 곳)의 경우 베어메탈 프로비저닝 힌트를 선언합니다. 이 힌트는 Omnitron에 대상 호스트에서 서비스를 설치 / 위치 확인 / 검증하는 방법을 알려줍니다:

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

직접 관리하지 않는 외부 호스트의 경우 `external: { host, ports }`가 포함된 스택 `serviceOverride`를 사용하는 것이 좋습니다(아래 참조). 이렇게 하면 프로비저닝을 비활성화하고 연결만 구성합니다.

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

여기에는 서비스 디스커버리 계층(`consul` / `k8s` 프로바이더 등)이 없으며, 베어메탈 구성은 설치 및 디스크 상의 레이아웃을 설명합니다. 라이브 외부 엔드포인트는 `serviceOverrides.external`을 통해 연결됩니다.

### 호스트 패키지 추적 {#tracking-host-packages}

호스트 의존성은 이를 사용하는 베어메탈 변형(variant) 아래에 선언하세요. 예를 들어 시스템 Tor 프록시를 사용하는 서비스는 호스트 배포판의 안정 릴리스를 추적할 수 있습니다.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

선택적 HTTPS 리포지토리는 `<VERSION_CODENAME>/main` 바이너리 채널을 선택합니다. 범위가 지정된 `Signed-By` 키를 사용하여 노드에 이를 구성하세요. 리포지토리가 없으면 호스트의 APT 정책이 후보를 선택합니다. `Requires=tor@default.service`와 같은 systemd 의존성은 서비스의 순서를 지정하며 패키지 버전 제약을 포함하지 않습니다.

`omnitron infra inspect <project>/<stack>`은 로컬 인덱스를 읽고 설치된 버전과 후보 버전, 패키지 보류(hold) 및 소스 불일치를 보고합니다. 관리자는 Console의 **Stacks → Diagnose → Inspect hosts**에서도 동일한 근거를 확인할 수 있습니다. 스택 프로비저닝은 버전을 확인하기 전에 권한이 없는 비공개 `0700` APT 상태 디렉터리에서 패키지 목록을 새로 고칩니다. 미리보기에는 새로운 전이적 의존성이 모두 나열됩니다. 프로비저닝은 선택 항목을 다시 확인하고 제거, 다운그레이드, 다른 설치된 패키지의 변경 또는 변경된 의존성 집합을 거부합니다. 패키지 유지관리자 스크립트가 서비스를 재시작할 수 있으므로 유지보수 기간 중에 라이브 업그레이드를 검토하세요. 패키지 확인은 점검 및 프로비저닝 시 실행됩니다. 배포 사이에 업데이트가 필요한 경우 호스트에 예약된 패치 유지보수를 구성하세요.

배포판 패키지 대신 검증된 아카이브로 제공되는 베어메탈 서비스의 경우 `binaryRelease`(`name`, `version`, `executables`, 그리고 `url`, `sha256`, 선택적 `directory`가 포함된 아키텍처별 `archives[arch]`)를 선언하세요. 프로비저닝은 호스트의 Python 3.9+ 검증기를 사용하여 아카이브 다이제스트를 검증하고 `/opt/omnitron/binaries/<name>/<version>` 아래에 실행 파일을 추출합니다.

Docker `tor` 프리셋에는 별도의 패키지 수명 주기가 있습니다. Alpine 3.24 엔트리포인트는 컨테이너에 이미 패키지가 설치되어 있는 경우를 포함하여 시작 시 안정(stable) 브랜치에서 Tor를 확인합니다. 실행 중인 프로세스는 재시작될 때까지 현재 바이너리를 유지합니다. 시스템 프록시와 어니언 게이트웨이를 독립적으로 점검하세요.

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

`omnitron infra status` / `omnitron infra ps`가 이를 출력합니다.

상태(health)는 컨테이너가 `running` 상태일 때만 현재 Docker 프로브로 판정됩니다. 중지, 일시 정지 또는 재시작 중인 컨테이너는 수명 주기 상태와 `health: none`을 보고하며, 이전 실행에서 Docker가 저장한 프로브는 현재 판정으로 재사용되지 않습니다. `startedAt`과 `healthCheck`(`{ completedAt, exitCode }`)는 컨테이너가 `running` 상태이고, `exitCode`가 안전한 정수이며, 나노초 정밀도 비교를 통해 `completedAt >= startedAt`임이 확인된 경우에만 `IStackInfraStatus['services'][name]`에 채워집니다. 즉, 동일한 밀리초 이내라도 이전 컨테이너 인스턴스의 프로브는 폐기됩니다. `healthCheck`는 마지막으로 완료된 네이티브 프로브에 대한 진단 메타데이터입니다(집계된 `health`와 별개이며, 더 새로운 프로브가 완료되지 않은 동안 폴링 간에 반복될 수 있습니다). 보존 허용(preservation admission)과 `doctor`(`infra.health-probe`)는 최신 네이티브 프로브를 필수로 요구합니다. 현재 `(containerId, startedAt)`에 대해 가장 최근에 완료된 프로브가 누락되었거나, 오래되었거나(기본값 60초 또는 `interval + timeout` 초과), 실패한 경우(`exitCode !== 0` 또는 `failingStreak > 0`)에는 Docker의 집계된 `healthy` 문자열만으로는 더 이상 충분하지 않습니다. 보존 사전 점검(preservation preflight)은 변경되지 않은 정상 컨테이너 세대에 오래되었거나 실패한 프로브가 남아 있는 경우 `probe-pending`을 보고하여 시작 후 허용 검사가 관측 제한 시간 내에서 대기할 수 있도록 하며, 프로브 근거를 확인할 수 없는 경우 `probe-unverified`로 차단합니다. 종료 실패, OOM 킬 및 그 원인은 `error`에서 계속 확인할 수 있습니다. 동일한 측정값이 CLI, Console(**Not ready**) 및 토폴로지에도 제공됩니다.

로컬 Docker 데몬 재시작 후, 2분 이내에 형제 컨테이너가 재시작된 경우 종료 코드 `255`로 종료된 유지된 `always`/`unless-stopped` 컨테이너는 자동으로 복구되며, 다시 로드된 체크아웃 게이트웨이는 마운트된 트리와 Lua 바이트를 교체된 워커와 대조하여 검증합니다(이전 백엔드를 연결하려면 `omnitron stack revalidate --checkout-restart` 또는 `xec update revalidate`를 사용하세요).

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

조정자는 30초마다 실행되며, 필요시(`omnitron infra up` / `infra down`) 요청에 따라서도 실행됩니다.

### 변경된 선언 적용 {#applying-changed-declarations}

프로젝트 설정을 다시 읽은 후 중지되었거나 실패한 스택을 시작하면 현재 인프라 선언을 다시 해석합니다. 로컬 매니저와 수신 노드는 동일한 프로비저닝 경로를 통해 이 계획을 적용합니다. 기존 옵저버는 재사용되며, 최초 선언은 영구 캐시가 아닙니다. 이미 실행 중인 스택을 시작하는 작업은 여전히 멱등성(idempotent)을 유지하며 설정 변경 사항을 배포하지 않습니다.

이미지, 환경 변수, 마운트, 명령 또는 네이티브 상태 확인이 변경되면 일반적인 사양 조정을 거칩니다. 영향을 받는 컨테이너만 다시 생성되며, 변경되지 않은 서비스는 네이티브 식별자를 그대로 유지합니다. 이름 지정 볼륨(named volume)은 그대로 유지됩니다. 데이터베이스나 버킷 설정을 변경하면 컨테이너 사양이 변경되지 않았더라도 이전 준비 상태(readiness) 결과가 무효화되며, 필수 설정이 다시 성공해야 합니다. 컨테이너 교체는 영향을 받는 서비스에 중단을 일으킬 수 있으므로, 변경된 선언을 적용하기 전에 중단을 계획하고 데이터/스키마 호환성을 확인하시기 바랍니다.

이전 정의를 교체하기 전에 전체 후보가 먼저 해석됩니다. 이전 상태 점검, 네이티브 조정 및 엔드포인트 정리가 먼저 완료(drain)됩니다. 동시 프로비저닝, 중지, 소유권 갱신 또는 백엔드 핸드오프는 동일한 스택에 대한 충돌 작업을 조용히 승인할 수 없습니다. 재시도에 실패하면 진단 및 재시도를 위해 옵저버와 수락된 원하는 상태(desired state)가 보존됩니다. 유효하지 않은 해석이 발생하면 이전 정의가 그대로 유지됩니다.

선언을 제거하면 해당 옵저버가 해제되지만, 해당 컨테이너나 데이터는 삭제되지 **않습니다**. 명시적인 제거를 위해서는 스택이 소유한 리소스에 대한 일반적인 검토 기반 중지 경로가 여전히 필요합니다. 모니터링 전용 소유권 갱신도 별개로 유지되며, 유지된 컨테이너의 사양을 변경할 수 없습니다.

빌드 후 `apps/omnitron`에서 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`을 실행하면 네이티브 재구성, 멱등적 재시도, 그리고 유지된 볼륨 센티넬(volume sentinel)을 사용한 검토 기반 중지/시작을 테스트할 수 있습니다. 이 테스트 픽스처는 캐시된 `alpine:3.24`에서 격리된 두 개의 컨테이너를 사용하며 포트를 게시하지 않고, 검증 후 자체 컨테이너와 임시 볼륨만 제거합니다.

### 중지한 컨테이너가 다시 시작되는 경우 {#a-container-you-stopped-comes-back}

이는 운영자가 가장 먼저 마주치는 동작이며 다른 현상으로 오인하기 쉽습니다. **실행 중이 아닌 선언된 서비스는 한 틱(tick) 이내에 다시 시작됩니다** — 컨테이너를 중지한 후 최대 30초가 지나면 `docker stop`이 되돌려진 것처럼 보입니다. 데몬은 `Service not running — auto-restarting` 로그를 기록합니다.

인프라에 장애 상황을 재현하려고 하기 전에 이 점을 알아두는 것이 좋습니다. `docker stop sample-dev-redis`는 서비스를 계속 중지 상태로 두는 대신 다음 조정 틱까지만 유지됩니다. 컨테이너 자체의 `RestartCount`는 `0`으로 유지되는 반면(Docker가 수행한 것이 아니므로) `StartedAt`은 변경되며, 이를 통해 Docker 재시작 정책과 구분할 수 있습니다. 서비스를 계속 중지 상태로 유지하려면 `omnitron infra down`(조정자가 수정해야 할 드리프트가 아닌 선언된 의도임)으로 중지하거나 데몬이 관리하지 않는 일회성 컨테이너를 실행하세요.

### 재시도를 중단하는 시점 {#when-it-stops-trying}

재시작에 실패하면 지수 백오프(exponential backoff)가 적용됩니다. 30초에서 시작해 두 배씩 증가하며 최대 15분까지 늘어납니다. 실행 중인 **비정상(unhealthy)** 컨테이너의 복구에도 동일한 지연이 사용되며, 새 컨테이너가 아직 정상 상태가 되지 않은 성공적인 생성 시도를 포함하여 모든 재생성 시도를 횟수에 포함합니다. `starting` 상태, 알 수 없는 상태, 그리고 단순한 생성 호출 성공만으로는 복구로 간주하지 않습니다. 실패한 필수 설정 없이 실행 중인 컨테이너가 `healthy`로 관찰되거나(또는 네이티브 프로브를 선언하지 않은 경우) 지연이 초기화됩니다. 백오프 상태는 데몬의 진단 로그에 계속 표시됩니다.

비정상(unhealthy) 컨테이너 복구에는 다음 조건이 모두 충족되어야 합니다:

- 동일한 전체 컨테이너 ID 및 `StartedAt`에 대해 완료되었으나 실패한 서로 다른 Docker 프로브가 존재해야 합니다. 캐시된 단일 결과를 다시 읽는 것은 별도의 실패로 계산되지 않습니다.
- 해당 비정상 인스턴스가 처음 유효하게 관찰된 시점으로부터 최소 60초가 경과해야 하며, 마감 시간 이후에 새로운 실패가 발생해야 합니다.
- 마지막 프로브가 60초 이내의 것이어야 하며, 미래 시점이거나 현재 컨테이너 시작 시점 이전의 날짜가 아니어야 합니다. 네이티브 증거가 누락되었거나 유효하지 않으면 컨테이너를 그대로 두고 복구가 대기 중인 이유를 로그에 기록합니다.
- 재시도 지연 시간이 만료되어야 하며, 제거 직전에 새로운 네이티브 검사를 수행해야 합니다. 이미 복구되었거나, 재시작되었거나, 교체된 컨테이너는 해당 결정을 취소합니다.

Docker 자체의 `restarting` 상태는 네이티브 재시작 정책에 맡깁니다. 자동 상태 복구와 일반 프로비저닝은 동일한 컨테이너별 변경 잠금(mutation lock)을 사용하며, 모니터링 소유권이 핸드오프되기 전에 두 작업 모두 완료됩니다. Omnitron 할당 레이블이 일치하는 정확한 네이티브 ID만 제거할 수 있습니다. 프로브 명령의 출력은 `healthCheck`에서 제외됩니다. 메타데이터에는 완료 시간과 종료 코드만 포함되므로, 이 진단 필드를 통해 명령 출력이 유출되지 않습니다.

백엔드 핸드오프는 네이티브 실패 증거와 재시도 지연을 유지합니다. 이전 스냅샷을 가져오면 새로운 확인 창(confirmation window)이 시작됩니다. 과거 폴링 횟수로는 개별 실패를 증명할 수 없습니다. 이전 백엔드로 롤백하면 해당 버전의 복구 정책이 복원되며, 최신 안전 보장은 유지되지 않습니다.

Docker의 실제 프로브 타임스탬프와 경과된 유예 시간을 확인하려면 빌드 후 `apps/omnitron`에서 `node test/runtime/native-health-recovery.mjs dist`를 실행하세요. 이 테스트는 네트워크, 포트, 볼륨 없이 0.25 CPU, 32 MiB 메모리의 일회성 컨테이너 하나에서 캐시된 `alpine:3.24` 이미지를 사용합니다. 최소 60초 동안 실제 실패와 복구를 관찰한 뒤 자체 컨테이너만 제거합니다.

## 유령 엔드포인트 정리기 {#phantom-endpoint-janitor}

비정상 종료되거나 제거된 앱은 상태 저장소에 오래된 환경 변수 주입 내역을 남깁니다. 유령 정리기(phantom janitor)는 이를 정리합니다:

- 제거된 앱에서만 참조되는 엔드포인트 → 유령(phantom)으로 표시됩니다.
- 보존 기간을 초과한 유령 엔드포인트는 상태 저장소에서 삭제됩니다.
- 명시적으로 요청하지 않는 한 기반 Docker 컨테이너는 제거되지 않습니다(운영자가 데이터를 유지하려 할 수 있기 때문입니다).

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

`:` 앞의 문자열은 템플릿에서 사용되는 논리적 이름이며, `{ secret: 'X' }`는 데몬의 암호화된 시크릿 저장소(`omnitron secret set X ...`)에 있는 키를 가리킵니다. 시크릿은 **주입 시점(at injection time)**에 해석되며 디스크에는 절대 기록되지 않습니다.

## 서비스별 상태 확인 {#health-checks-per-service}

상태 확인(health check)은 중첩된 프로브 블록 집합이 아니라 단일 판별형 `{ type, target }` 쌍입니다:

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

네 가지 프로브 유형인 `http`, `tcp`, `command`, 그리고(JSON-RPC 2.0 데몬 및 RPC 노드용) `jsonrpc`가 있습니다. 인프라 게이트는 이를 사용하여 종속 앱의 시작 게이트를 해제할 시점을 결정합니다.

### 제한된 JSON-RPC 프로브 및 비공개 프로브 계정 {#bounded-jsonrpc-probes}

JSON-RPC 상태 확인은 `boundedProbe: true`를 선택적으로 활성화하지 않는 한 기존 `CMD-SHELL` 명령과 `containerSpecHash`를 그대로 유지합니다(명시적인 `docker.healthCheck`는 항상 우선합니다). `boundedProbe`를 전환하면 불변(immutable) Docker 상태 확인이 변경되므로 양방향 모두 검토를 거친 컨테이너 교체가 필요합니다(`--infrastructure preserve`는 사양 불일치를 거부합니다):

- **예산화된 타임아웃 및 안전한 `curl` 플래그:** 외부 Docker `timeout >= 2ms`(기본값 `'10s'`)가 필요합니다. Omnitron은 전체 전송 시간 예산을 Docker 타임아웃의 80%로, 연결 타임아웃은 그 절반인 최대 `2s`(최소 `1ms`, 예: `10s` → 연결 `2s`, `--max-time` `8s`)로 설정하고 `curl -q -sf --globoff --noproxy '*'`를 실행합니다(`.curlrc`, 프록시, URL 글로빙 비활성화). `requireResult`가 없으면 외부 셸을 `exec curl ... --output /dev/null`로 대체합니다.
- **엄격한 JSON-RPC 2.0 검증(`requireResult: true`):** 컨테이너 내부에 `boundedProbe: true`, `curl` 8.4+ 및 `jq`가 필요합니다. 응답 크기를 `--max-filesize 65536`(64 KiB)로 제한하고 curl 종료 코드 `0`, HTTP `200`, 그리고 단일 JSON-RPC 2.0 객체(`jsonrpc == "2.0"`, `id == "health"`, `error` 필드 없음, `has("result")`, `.result != null` — `false`와 `0`은 유효함 — 및 유한한 숫자)인지 검증합니다. `jq`가 없으면 프로브가 실패하며, 본문과 파싱 오류는 폐기되어 프로브 출력이 유출되지 않습니다.
- **엄격한 스트리밍 프로필(`resultProfile: 'strict-v1'`):** 선택적 강화 모드로, `boundedProbe: true`, `requireResult: true`, 외부 Docker `timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+(`--stream`), GNU coreutils `timeout`(`--foreground` 없는 프로세스 그룹 시그널링), 그리고 종료된 하위 프로세스를 수거(reap)하는 컨테이너 init이 필요합니다. `curl`은 Docker 타임아웃의 70%(`--max-filesize 65536`)를 할당받고, 80% 지점의 독립적인 `LC_ALL=C timeout --signal=KILL` 워치독이(중단된 `jq` 파서를 포함한) 전체 프로세스 그룹을 종료하며, `jq -ne --stream`은 `jq`가 값을 축약하기 전에 중복된 최상위 엔벨로프 필드(이스케이프된 표기법 및 분리된 객체 값 포함), `> 64`의 중첩 깊이, 무한대/NaN 숫자를 거부합니다. `resultProfile`을 생략하면 기존에 생성된 명령이 바이트 단위로 동일하게 유지됩니다.
- **볼트에서 프로비저닝된 프로브 자격 증명(`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):** [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)를 사용하여 자격 증명을 프로비저닝하거나 순환할 수 있으며, 이 명령은 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`(`0700` 디렉터리 내에 `0600` 권한)를 기록합니다. `docker.volumes`에 **상위 디렉터리**를 읽기 전용(`readonly: true`)으로 마운트한 다음(직접 파일 바인드 마운트는 원자적 순환 시 이전 inode를 고정하므로 절대 사용하지 마세요), `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`를 설정하고 인라인 `auth`는 생략하세요. 격리된 서비스 그룹에서 스택 재정의 `internalProbeAuth: 'basic' | 'digest'`를 설정하면 자동으로 `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` 및 `/run/probe/health.netrc`에 마운트되는 전용 읽기 전용 `probe-netrc` 볼륨이 강제 적용됩니다(다이제스트나 영수증에 자격 증명을 기록하지 않고 컨테이너 생성 후 고정된 로컬 `health.netrc` inode에서 채워지며, 인라인 `jsonrpc.auth`는 금지됩니다). 쿠키 인증 데몬에는 사용자 지정 `command` 또는 `docker.healthCheck`가 필요합니다.

## API 게이트웨이 통합 {#api-gateway-integration}

`gateway`가 설정되면(프리셋 또는 사용자 지정), Omnitron은 사용자의 `configDir`과 자동 생성된 업스트림 맵(`gateway-render.ts` 및 `presets/gateway-openresty.ts`에서 렌더링됨)을 결합하여 OpenResty 설정을 구체화합니다.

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

즉, 앱 프로세스의 포트가 바뀌더라도 운영자가 작성한 nginx 설정은 변경되지 않으며, 생성된 업스트림 맵이 항상 현재 위치를 가리킵니다. 로컬 Unix 도메인 소켓으로 라우팅할 때는 `GATEWAY_UPSTREAM_TRANSPORT=unix`를 설정하세요. Omnitron은 TCP 업스트림에 필요한 경우에만 조건부 호스트 TCP 방화벽 규칙을 엽니다.

## 호스트 소유 퍼블릭 인그레스 {#host-owned-public-ingress}

멀티 테넌트 프로덕션 Linux 호스트의 경우, `OmnitronInfra`는 애플리케이션 스택 및 데몬 재시작과 독립적으로 하나의 퍼블릭 OpenResty 컨테이너를 소유합니다. 이 컨테이너는 전용 `omnitron.host-ingress.*` 레이블을 가지며, 스택 해체나 일반 `infra down` 명령에서 선택되지 않도록 `omnitron.managed`, 프로젝트 및 스택 레이블을 의도적으로 생략합니다. 상태와 프라이빗 불변 인증서 스냅샷은 `~/.omnitron/host-ingress`에 저장되며(제한적인 권한으로 백업하세요), 게시는 `@sha256:...` 다이제스트로 고정된 이미지에 대해 `--pull never`, Linux `flock` 잠금, 그리고 제한된 컨테이너 리소스 상한(`1` 워커, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs)을 사용합니다.

호스트를 한 번 구성합니다(구성 후 설정은 불변이며, 제어 리스너는 `127.0.0.1`에만 바인딩됩니다):

```bash
omnitron --json infra ingress configure host.json
```

`host.json`은 `image`(`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot`, 그리고 `proxyPolicy`(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 또는 `{ "mode": "direct", "trustedCidrs": [] }`)를 지정합니다. 알 수 없는 HTTP 호스트와 알 수 없는 TLS SNI는 거부됩니다.

애플리케이션은 전체 `(project, stack, app)` 소유자 튜플을 키로 하는 Compare-and-Swap 세대(generation)를 통해 라우트를 게시합니다(`expectedGeneration: null`은 첫 번째 게시 시에만 허용되며, 업스트림은 리터럴 `127.0.0.1` 또는 `::1`로 제한되고, `maxBodyBytes`의 기본값은 `16 MiB`이며 허용 범위는 `1–128 MiB`입니다):

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 읽기 전용 상태: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 읽기 전용 어드미션 검사(소유권, 예약된 포트, 스키마, 인증서 SAN/키 일치 여부; `nativeConfigValidated: false` 보고) |
| `omnitron --json infra ingress validate <manifest>` | `current`를 변경하지 않는 불변 스테이징 + 실제 `nginx -t` 검증(`nativeConfigValidated: true`, `ownerRevision` 반환) |
| `omnitron --json infra ingress apply <manifest>` | 원자적 심볼릭 링크 게시 + 루프백 세대 확인 응답(`preparedOwnerRevision` 및 초기 레거시 `takeover` 지원) |
| `omnitron --json infra ingress remove <manifest>` | 다른 테넌트를 그대로 유지한 채 하나의 `(project, stack, app)` 소유자 제거 |
| `omnitron --json infra ingress restore <manifest>` | 다른 테넌트에 영향을 주지 않고 `expectedGeneration` + `expectedOwnerRevision`으로 보호된 상태에서 하나의 소유자를 `fromGeneration`으로 롤백 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 두 번째 테넌트가 참여하기 전에 초기 시퀀스 1 레거시 오리진 핸드오프 롤백 |
| `omnitron --json infra ingress recover` | 비정상 종료 후 중단된 게시 또는 인수(takeover) 저널 완료 또는 롤백 |

배포 중에 다른 테넌트에 영향을 주지 않고 특정 테넌트만 유지보수 모드로 전환하려면 도메인, TLS 및 `reservedPorts`는 그대로 유지하고 해당 위치를 `[{ "path": "/", "deny": 503 }]`으로 교체합니다(`503`, `Retry-After: 60`, `Cache-Control: no-store` 응답 제공). 앱이 소유한 호스트 네트워크 오리진에서 초기 마이그레이션을 수행할 때는 첫 번째 `validate`/`apply` 시 `takeover` 디스크립터(`containerId`, `containerName`, `expectedLabels`, 및 고정된 리프 DER `certificateSha256` 프로브)를 제공하며, `stack start --infrastructure preserve --dry-run`은 검증된 이전 인스턴스를 `retainedIngress` 아래에 추적합니다. 이제 라우트가 철회된 후 전체 `stack stop`을 실행하면 이후의 서빙 세대, 활성 호스트 프록시, 은퇴한 이전 인스턴스 ID를 검증하고 불완전한 중지 도중 자동 재생성을 차단하면서 원래 프로젝트의 제거를 완료할 수 있습니다. 자세한 내용은 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md)를 참조하세요.

## 스토리지 루트 및 배치 예약 {#storage-roots-and-batch-reservations}

로컬 볼륨이나 MinIO 오브젝트 스토리지를 확장하는 장기 실행 작업은 여유 디스크 공간을 두고 경합하는 대신 컨트롤러가 소유한 SQLite 예약을 통해 용량을 조율할 수 있습니다. VM 이미지, 백킹 스토리지 및 스크래치 디렉터리에 대한 인스턴스 로컬 파일시스템 식별자(`device` + `inode`)는 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`로 저장합니다(초기값은 `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, `OMNITRON_STORAGE_SCRATCH_ROOT`를 통해 시드할 수 있으며, `SavedDaemonConfig.storageRoots` 아래에 영구 저장되고 RPC 데몬 설정에는 절대 노출되지 않습니다). 가상 스토리지 루트가 구성된 관리형 마스터 데몬에서는 이 동일한 루트가 [컨트롤러 메트릭 예비 공간 보호](./observability.md#metric-persistence-and-confirmation)도 활성화합니다.

세 개의 퍼블릭 서브패스가 공유 어드미션, 예산 및 신뢰할 수 있는 워커 연결 헬퍼를 노출합니다:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, 및 타입
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — 공유 디바이스,
  마운트별 제한 및 VM/백킹/스크래치 루트 전반에 걸쳐 최대 증가량을 예약하고(`minio-data`의
  경우 `2x` 증가량 반영), 최신 관측 결과(`OmnitronInfra.observeStorage`,
  `storageStatus`, `guardStorageDecline`, `guardStorageRecovery`,
  `readStorageRecovery`, `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`)를 기반으로 각 배치를 제출하며,
  컨트롤러 재시작 시에도 미처리 티켓을 유지합니다. `StorageBatch`에
  `observedSettlement: true`를 전달하면 `submitStorage`/`settleStorage`에서
  정확한 깊은 티켓 동등성(`isDeepStrictEqual`), 디스패치 전 **모든** 활성 보류(hold)에
  대한 전체 재검사(최신 관측이 실행되는 동안 어떤 보류라도 변경된 경우 실패), 그리고
  용량을 해제하기 전 현재 소유자 및 토폴로지와 일치하는 최신 쓰기 후 관측(`settleStorage({ ticket, outcome, snapshot })`)을
  요구합니다(레거시 컨트롤러가 반환된 리스에서 `observedSettlement: true`를 생략하면
  `runStorageBatch`는 보호되지 않은 쓰기로 폴백하는 대신 미제출 예약을 취소하고
  `{ state: 'reconcile', batch }`를 반환합니다). 인벤토리를 새로 고치거나 공간을 예약하지
  않고 어드미션과 정확히 동일한 풀 예산 모델을 사용하여 수동적 소유자 확인 기준 여유 공간(`StorageHeadroom`)
  또는 결합된 계획 피크 여유 공간(`StoragePeakHeadroom`, `requiredBytes`, `deficitBytes` 및
  `fitsPeak` 포함)을 계산하려면 `readStorageHeadroom(authority, policy, observation)`(선택적으로
  4번째 `peak: StoragePeak` 인수를 전달)을 호출합니다(`storageStatus({ ...scope, headroom: snapshotId })`는
  소유자가 유지한 스냅샷 및 라이브 보류 기준선에 대해 `StorageStatus.headroom`을 바인딩합니다).
  토폴로지 키를 검사하고 인스턴스 전환 전반에서 최신 실행 에포크를 검증하려면
  `storageTopology(snapshot)` 및 `storageSuccessor(previous, successor)`를 사용하세요.
  버전이 지정된 배치는 `reserveStorage` 시 64자리 16진수 `jobVersion`과 `withdrawalDigest`를
  전송하고(`withdrawalDigest`가 설정된 경우 `snapshot.readyDecline === true` 필요),
  클레임/실행 또는 정산 전에 `reserveStorage`와 `submitStorage` 모두 이후에 `storageStatus`를
  통해 `outstandingVersionDigest`, `withdrawalDigest`, 및 `outstandingTopology`를 검증합니다.
  `withdrawalDigest`가 설정된 상태에서 용량 거부(`insufficient` / `expired`를 포함한
  `paused_capacity`), 반환된 리스의 `observedSettlement: true` 누락, 또는 디스패치 전
  티켓 만료가 발생하면 예약을 유지하고 `declineReady`가 철회를 검증하고 리비전을 진행할 때까지
  `{ state: 'reconcile', batch }`를 반환합니다.
  런타임 재시작 준비, 롤백 보류 또는 백엔드 핸드오프 전에 `OmnitronDaemon`은
  `StorageAdmission.assertDrained()`를 호출하며, 스토리지 보류, 활성 거부 또는 복구 가드,
  또는 확인되지 않은 `retainCommit` 정산(`commits.pending`)이 미정산 상태로 남아 있는 동안에는
  핸드오프를 거부합니다. 응답이 손실된 후에는 다시 정산하거나 제출하기 전에
  `OmnitronInfra.storageStatus`를 통해 조정하세요.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — 파일시스템별
  예비 공간(1–8 GiB로 제한된 용량의 1/64)과 MinIO 쓰기 여유 공간(크기를 알 수 없는
  파트의 경우 최소 1% + 1 GiB, 크기를 아는 파트의 경우 `2x`)을 계산하며, 복사본을
  생성하기 전에 예비 공간 검사에서 거부될 때 `omnitron --json backend install`이
  내보내는 `RuntimeCopyRefused`(`kind: 'runtime-copy-refused'`)를 노출합니다.
  Console의 **Containers → Check space**와 `omnitron doctor --volumes-only`도
  이 동일한 마진을 읽습니다.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — 신뢰할 수
  있는 소유자 프로세스 내부에 **새로운** 전용 단일 인스턴스 설치형 `BootstrapProcess`를
  생성하고, 기존 워커에 합류하거나 워커 내보내기 또는 설정에서 실행기를 탐색하지 않고도
  설치된 Titan 인스턴스에 하나의 단일 클레임 `StorageExecutor`를 연결합니다.
  엄격한 9개 키 옵션 객체(원본 활성 진입점인 `bootstrapPath`, `processName`, 릴리스
  별칭이 `defineSystem().name`과 다를 때 선택 사항인 `definitionName`, 정확한 `root`
  생성자, `entry.mode === 'bootstrap'`으로 라이브 검증된 `InstalledRuntimeContext`,
  단일 클레임 `executor`, null이 아닌 `approval`, 선택적 `recoveryId`, 그리고 모든 시작
  경계에서 호출되는 `current()` 활성/리스 검사)를 검증합니다. 대기(standby), `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, 다중 인스턴스 풀 또는
  `afterCreate` 훅 누락은 거부합니다. `afterCreate(app, ModuleClass)` 전에
  `executor.prepareAttachment(app, root, approval, recoveryId)`를 실행하며,
  `finally`에서 항상 `cancel()`을 호출하고 `{ staged: true }`일 때 `attached`를 대기하며,
  `attached === true`가 확인된 경우에만 실행기를 열린 상태로 유지하고, 거부, 실패 또는
  `shutdown()` 시 멱등성이 보장되는 단일 종료 해제를 보장합니다.

### 신뢰할 수 있는 스토리지 작업 및 제한된 로컬 저널 {#trusted-storage-jobs}

워커 비정상 종료 이후에도 중복 실행하거나 예약된 용량을 조기에 해제하지 않아야 하는 신뢰할 수 있는 스케줄러의 경우, `openStorageJournal`과 `bindStorageJob`을 함께 사용하십시오([storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md) 참조):

- **정책 고정(`StorageJobPolicy`) 및 적용 범위 사전 점검(`doctor --storage-job`)**:
  `project`, `stack`, `job`, `expectedOwner`, 최대 `32`개의 고유한 `(service, role)` 대상(`role`은 `'postgres-data' | 'postgres-wal' | 'minio-data'` 중 하나, 64자리 16진수 `containerId`, `startedAt`, 절대 경로 `mount`, 양수 `maxBytes`), 그리고 선택적 `maxScratchBytes`를 고정합니다. 모든 `'postgres-data'` 고정 항목에는 동일한 `service`에 대해 일치하는 `'postgres-wal'` 고정 항목이 필요하며, 그 반대도 마찬가지입니다. 공간을 예약하거나 쓰기 작업을 전송하지 않고 단일 `OmnitronInfra.observeStorage()` 호출을 기준으로 정책 적용 범위를 검증하려면 `omnitron --json doctor --storage-job <policy.json>`(`<= 128 KiB`, 호출자 소유, 링크 및 그룹/전체 쓰기 권한 없음, `--compare-volumes`와 상호 배타적)을 실행하십시오(1부터 시작하는 대상 순번이 포함된 `data.jobCoverage`, `'scratch'`, `writeVerified: false`, 그리고 적용 범위가 불완전할 경우 `infra.storage-job` 진단 결과 반환).
- **런타임 및 파일시스템 불변 조건(`openStorageJournal`)**: `node:sqlite`를 지연 로드하며 **`enableDefensive` 및 `StatementSync.prototype.iterate`가 포함된 POSIX + `node:sqlite`**가 필요합니다(테스트 기준: **Node.js 24.13.0**). 저널 경로는 `process.getuid()`가 소유한 `0700` 디렉터리 내부의 심볼릭 링크가 없는 정규 경로여야 하며, `0600` 단일 링크 파일(`umask 077` 권장) 및 SQLite 외부에 저장된 안정적인 32바이트 `integrityKey`(`close()` 호출 시 0으로 초기화)가 필요합니다. 프로비저닝 중에만 `create: true`를 **한 번** 전달하고 일반 시작 시에는 생략하십시오. 모든 메타데이터와 슬롯별 레코드는 고정 너비로 패딩되고 HMAC-SHA256으로 봉인되므로, 용량이 가득 찬 상태에서 종료 업데이트가 발생해도 데이터베이스 크기가 커지지 않으며 디스크에 평문 비즈니스 ID, 소유자, 마운트 경로 또는 해시가 기록되지 않습니다.
- **제한된 용량(`StorageJournalFullError`)**: `maxEntries`의 기본값은 전체 수명 ID `1024`개입니다(정산 완료 및 롤백된 항목 포함). `store.capacity()`는 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`를 보고합니다. `maxEntries = 1024`일 때 `maxDatabaseBytes`는 `8.25 MiB`(`(maxEntries + 32) * 8192`), `settlementReserveBytes`는 `17.5 MiB`(`2 * maxDatabaseBytes + 1 MiB`), `quotaBytes`는 `25.75 MiB`입니다. ID 할당량이나 파일시스템 쿼터를 소진하면 `StorageJournalFullError`(`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`)가 발생합니다.
- **실행, 철회 및 펜싱된 복구**: 이전에 처리되지 않은 인가된 작업에 대해서만 `store.approve(approval)`을 호출하고, 반환된 `StorageJobKey`를 영속화한 다음 `jobs.run(key.id)`를 실행하십시오. `run(id)`는 `observedSettlement: true`를 사용하여 실행 전에 현재 소유자, 영속화된 작업 버전, 철회 증명 및 스토리지 토폴로지를 검증하며, 불확실한 결과가 발생하면 `{ state: 'reconcile', batch }`를 반환합니다. 재시작 후에는 `create: true` 없이 저널을 다시 열고 `store.matchesApproval(reconstructed, savedKey)`를 검증한 뒤 `jobs.reconcile(savedKey.id)`를 호출하십시오. `reconcile`은 새 작업을 예약, 제출 또는 실행하지 않으며 `approve()`도 절대 호출하지 않습니다.
  - **`StorageApproval.evidence` 및 읽기 전용 의무/클레임 조회**: 선택적 `evidence: { proofSha256, review }`(둘 다 소문자 64자리 16진수 SHA-256)를 첨부하여 승인을 스키마 `'storage-job/2'`에 바인딩합니다(`+192` 예약 슬롯 바이트 추가, `matchesApproval`에서 문자 그대로 일치해야 함; 기존 승인은 `'storage-job/1'` 유지). 발급, 클레임, 제출 또는 정산을 수행하지 않고 미해결 상태의 증거가 있는 `StorageObligation`(만료되었으나 미결제 상태인 예약 포함)을 검사하려면 `store.readObligation(id, authority)`(`authority`: `storageStatus` + `observeStorage`)를 사용하고, 소유자가 티켓을 닫은 후에도 로컬 `{ deadlineMs, dispatched }` 스냅샷을 조회하려면 `store.readClaim(key, approval)`을 사용하십시오(만료되어도 클레임은 삭제되지 않으며, 두 값 모두 애플리케이션 커밋을 증명하지는 않습니다).
  - **승인 전 거부 가드(`OmnitronInfra.guardStorageDecline` 및 `TrustedJournal.declineUnapproved`)**: `approve()`가 커밋되기 전에 후보를 거부할 때는 `guardStorageDecline`(`attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology` 및 SHA-256 `guardBinding`에 바인딩된 `StorageDeclineGuard`)을 통해 영구적인 네임스페이스 배제를 획득하여 `result: 'declined-unapproved' | 'approval-won'` 및 `receiptDigest`와 함께 해제되거나(`recovery: { successor, fenceDigest }` 조건으로 회수되기 전까지) `reserve`, `submit`, `declineReady` 및 소유자 인계를 차단합니다. 로컬 저널에서는 `store.unapprovedKey(input)`, `store.declineUnapproved(input)`(`approve()`와 원자적으로 경합하도록 동일한 저널 슬롯에 종료 상태 `'storage-job/declined-unapproved/1'` 기록) 및 `store.readUnapprovedDecline(input)`이 응답 유실 상황에서도 승인 전 거부를 기록하고 확인합니다.
  - **`store.declineReady(options: StorageDeclineOptions)`**: 클레임되지 않은 `'ready'` 항목을 `'withdrawn'`(`StorageJobEntry['state']`)으로 원자적으로 전이하고, `storageStatus({ ...scope, declineId })`(`declineCheck: { id, released, sampledAfterMs }`)를 확인하며, 철회 관측의 `measuredAt`이 `sampledAfterMs`(소유자 시계 기준)보다 엄격히 크도록 요구하고, `release?: Readonly<StorageDeclineRelease>`를 통해 이전의 `approval-won` 가드를 바인딩한 다음, `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`을 제출하고, 컨트롤러가 애플리케이션 영수증 없이 `revision + 1`에서 `declined`를 기록했음을 확인한 후에만 `true`를 반환합니다(`StorageJobJournal.withdrawalDigest?`가 증명 다이제스트를 제공합니다). 확인 응답이 누락되면 해당 의무는 미해결 상태로 유지됩니다.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` 및 배타적 복구 세션 할당(`guardStorageRecovery` / `readStorageRecovery`)**: 예기치 않은 소유자 손실 이후 엄격히 더 새로운 `successor` 실행 권한(더 높은 에포크와 동일한 루트 정책 다이제스트) 아래에서 커밋되고 만료되었으며 제출 및 버전이 지정된 것으로 입증된 작업에 대한 비상 단일 시도 정산입니다. `StorageRecovery`(`outcome: 'committed'`, `successor`, 64자리 16진수 `fenceDigest`, 그리고 복구 세션이 할당된 경우 `permitDigest`)를 반환하는 `readFence(key)`, `successor` 아래에서 티켓 만료 후 수행된 두 번의 새로운 관측, 변경되지 않은 스토리지 토폴로지가 필요하며, 원장에 영구적인 `minimumEpoch` 하한을 기록합니다. 복구 중에 수신 세션이 생성되는 경우 `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`를 호출하기 전에 새 UUIDv4와 전체 `StorageRecoveryPermit`(소문자 SHA-256 `effectDigest` 및 전체 정밀도 `sessionDigest` 포함)을 영속화하고, `readStorageRecovery(permit)`을 통해 `state: 'assigned'` 및 `storageRecoveryDigest(permit)`를 확인한 뒤, `readFence(key)`에 `permitDigest`를 바인딩하고 `permit`을 `store.recoverCommitted`에 전달하며(`recoveryAcquiredMs`보다 엄격히 이후의 관측 필요), `state: 'settled'`를 확인하여 수신 측에 영속화한 다음, `readStorageRecovery(permit)`가 `state: 'released'`를 보고할 때까지 정산 이후의 새로운 관측을 사용하여 `{ action: 'release', permit, recovery, snapshot }`으로 해제하십시오. 복구 가드가 활성화된 동안에는 수락, 거부 가드, `declineReady`(`declineCheck` 보류) 및 소유자 인계가 계속 차단되며, 동시 복구 리더는 수동적 상태를 유지합니다.
  - **보존된 커밋 영수증(`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**: `StorageJobPolicy`와 `openStorageJournal` 모두에서 `retainCommit: true`를 설정하여 **새** 저널에서 옵트인합니다(정책 봉인 및 작업 버전이 변경되며, `snapshot.commitReceipts === true` 및 `proofSha256` + `review`가 포함된 `StorageApproval.evidence`가 필요합니다). 컨트롤러는 진행 중인 보존 홀드와 미확인 정산 전체에 걸쳐 공유되는 **256**개의 커밋 슬롯 중 1개를 예약합니다(가득 찬 경우 축출 없이 `reason: 'busy'`, `resource: 'commit limit'`와 함께 `paused_capacity` 반환; 롤백이나 취소 시 슬롯이 해제되는 반면 일반 커밋은 이를 정산 다이제스트로 원자적으로 교체하고 확인 응답을 받을 때까지 `assertDrained()`를 차단합니다). 이후 배치가 시작되거나 소유자 비정상 종료가 발생한 후에도(명시적 `successor` 권한 포함), `store.readCommitted({ key, approval, authority, successor? })`는 두 번의 수동적 정확 키 `storageStatus` 검사(최신 용량 샘플을 변경하지 않음)와 두 번의 독립적인 `readReceipt` 검사를 수행하고 `{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }`를 반환합니다. 먼저 로컬 애플리케이션 트랜잭션을 커밋한 다음 `authority.acknowledgeStorageCommit(receipt)`을 직렬로 호출하십시오(응답 유실 시 범위당 마지막 정확한 ACK만 반복).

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

스택을 레거시 호스트 소유 인프라(`postgres`, `minio`, `nominatim`)에서 마이그레이션할 때, `OmnitronRetainedBindings`(`omnitron retained-bindings`)는 양방향 Ed25519 + X25519 ECDH-ES/A256GCM 봉인을 사용하는 명시적 관리인 프로토콜로서 로컬 Unix 소켓을 통해 실행됩니다:

| 명령 | 동작 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 양방향 봉인을 위한 관리인 공개 키 ID를 출력합니다 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 정확한 선언 다이제스트와 대조하여 검토된 레거시 바인딩 티켓을 승인합니다 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 승인된 바인딩 캡슐을 봉인하거나 새 출력 파일에 적용합니다 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 이전에 승인된 바인딩 티켓을 철회합니다 |

## CLI 인터페이스 {#cli-surface}

| 명령 | 동작 |
| ------- | ------ |
| `omnitron infra up` | 모든 인프라를 프로비저닝합니다 |
| `omnitron infra down` | 관측된 Docker ID를 기준으로 소유한 독립형 컨테이너를 중지하고 제거합니다. 볼륨은 유지됩니다. 레거시 `--volumes` 플래그는 오류를 반환합니다. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 로컬 호스트 인벤토리 또는 선택한 스택의 관측된 컨테이너 및 구성을 표시합니다 |
| `omnitron infra logs [service] [-f] [-n N]` | 컨테이너 로그를 실시간으로 추적합니다 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 로컬 스택의 PostgreSQL 셸을 열거나 SQL을 한 번 실행합니다. 이 명령은 클라이언트의 종료 상태를 반환합니다. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 로컬 스택의 Redis 셸을 열거나 선택한 데이터베이스에서 Redis 명령을 실행합니다. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 등록된 스택에 대한 마이그레이션(`--release --ledger`를 통한 준비된 로컬 릴리스 마이그레이션 포함)을 검토, 실행 또는 검사하거나, 독립형 워크스페이스 마이그레이션 스크립트를 종속성 순서대로 실행합니다. [데이터베이스 마이그레이션](./migrations.md#preview-and-diagnosis)을 참조하십시오. |
| `omnitron infra reset --yes` | 소유한 독립형 컨테이너를 다시 생성하고 기존 볼륨을 재사용합니다. |

한 호스트에서 여러 스택이 동일한 서비스를 보유한 경우 소유 스택을 명시적으로 선택하십시오. CLI는 프로젝트 및 스택 레이블을 대조하고 ID로 검사된 컨테이너를 엽니다. 범위가 지정된 애플리케이션 데이터베이스가 없으면 명령이 오류와 함께 종료됩니다. 원격 스택의 경우 해당 노드의 터미널을 열어 그곳에서 명령을 실행하십시오.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 전체 레퍼런스: [CLI / 인프라](./cli.md#infrastructure).

## 장애 유형 {#failure-modes}

| 증상 | 원인 | 해결 방법 |
| ------- | ----- | --- |
| 앱이 "waiting for infrastructure" 상태에서 멈춤 | 필수 서비스가 비정상이거나 타임아웃됨 | `omnitron infra status`로 확인하고 `startupTimeout`을 늘려 주세요 |
| `omnitron infra up`에서 포트 충돌 오류 발생 | 두 스택이 동일한 포트를 두고 경쟁함 | 스택 설정에서 `portOffsets`를 사용하세요 |
| 리컨실러(Reconciler)가 컨테이너를 계속 재생성함 | 이미지는 변경되었으나 캐시가 오래됨 | `docker pull` 또는 `omnitron infra reset`을 실행하세요 |
| 앱에 팬텀(Phantom) 환경 변수가 남아 있음 | 이전 서비스 선언이 정리되지 않음 | 팬텀 정리기(janitor)가 자동으로 처리하므로 보존 기간 이후 다시 실행하세요 |
| 헬스 체크는 통과하지만 앱이 연결할 수 없음 | 네트워크 방화벽 또는 Docker 네트워크 불일치 | 컨테이너가 올바른 네트워크에 연결되어 있는지 확인하고 `omnitron infra logs <service>`를 점검하세요 |

## 안티패턴 {#anti-patterns}

- **앱 코드에 `DATABASE_URL`을 하드코딩하는 것.** 이 하위 시스템의 핵심 목적은 해당 값을 주입하는 것입니다. `process.env.DATABASE_URL`을 읽어 사용하세요.
- **핵심 서비스에서 `critical: true`를 생략하는 것.** 이 설정이 없으면 데이터베이스가 준비되기 전에 앱이 시작되어 치명적인 충돌이 발생합니다. 기본값은 `true`이므로 그대로 두세요.
- **DB 오프셋 없이 dev와 staging 간에 `redis` 인스턴스를 공유하는 것.** 키스페이스가 충돌합니다. `portOffsets`와 `redisDbOffset`을 사용하세요.
- **데이터베이스를 비우기 위해 컨테이너 재설정을 사용하는 것.** 재설정 시 네임드 볼륨(named volume)은 유지됩니다. 데이터베이스 내용을 변경하려면 해당 데이터베이스 자체의 검토된 유지 관리 절차를 사용하세요.
- **환경 변수 템플릿에 시크릿을 리터럴로 직접 포함하는 것.** `${secret:X}` 템플릿을 사용하세요. 데몬이 주입 시점에 복호화합니다.
- **리졸버(resolver)를 우회하여 Docker Compose를 수동으로 작성하는 것.** `omnitron.config.ts`와의 불일치로 인해 리컨실러 스래싱(thrashing)이 발생합니다.

## 프로비저닝 전 준비 상태 확인 {#readiness-before-provisioning}

환경을 시작하기 전에 `omnitron stack diagnose <project> <stack>`을 실행하거나 **Stacks → Diagnose**를 사용하세요. 이는 애플리케이션 훅(hook)의 드라이 런(dry-run) 실행이 아닌 상태 관찰 작업입니다. 포트를 예약하거나 새 소유자를 등록하지 않으면서, 프로비저닝과 동일한 리졸버를 사용하여 로컬 인프라 계획을 해석합니다.

자동으로 추론된 데이터베이스 및 버킷 요구 사항은 명시적 포트 또는 자격 증명 재정의(override)가 있어도 유지됩니다. 동일한 컨테이너에 대해 선언이 충돌하면 첫 번째 애플리케이션의 사양을 암묵적으로 선택하지 않고 계획을 거부합니다. 유효하지 않은 서비스 프리셋은 다른 레거시 계획으로 폴백(fallback)하는 대신 해석에 실패합니다. 지원 범위는 [Console 준비 상태 보고서](./console.md#stacks)를, 자동화 관련 내용은 [CLI 종료 코드](./cli.md#stack-management)를 참고하세요.

## 참고 문서 {#see-also}

- [설정](./configuration.md) — `infrastructure: { ... }`가 정의되는 위치
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronInfra` 메서드
- [아키텍처](./architecture.md#infrastructure-subsystem) — 전체 구조 내에서의 위치
