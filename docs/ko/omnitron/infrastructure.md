---
sidebar_position: 8
id: "ko/omnitron/infrastructure"
slug: "/ko/docs/omnitron/infrastructure"
title: "인프라"
description: "Postgres / Redis / S3 / 커스텀 컨테이너의 선언적 프로비저닝."
locale: "ko"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# 인프라 {#infrastructure}

Omnitron은 인프라를 **애플리케이션의 선언적 의존성**으로 취급합니다. 애플리케이션은 필요한 항목(Postgres 데이터베이스, Redis 인스턴스, 커스텀 블록체인 데몬 등 무엇이든)을 선언합니다. 소유 스택은 누락된 서비스를 프로비저닝하고, 연결 매개변수를 확인하며, 애플리케이션 시작 시 이를 주입합니다. 노드 할당이나 외부에서 관리되는 스택은 해당 서비스의 또 다른 복사본을 프로비저닝하지 않고 명시적인 연결 설정을 사용합니다.

배치와 바인딩을 검사하려면 [토폴로지 워크스페이스](./topology.md)를 사용하세요. 노드 간 복구, 리소스 인식 배치 및 데이터 복구는 [컨트롤 플레인 설계](./resilient-control-plane.md)를 따릅니다. 컨테이너를 프로비저닝하는 것만으로는 이러한 보장이 구현되지 않습니다.

`apps/omnitron/src/infrastructure/` 기준으로 검증됨:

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
- `phantom-endpoint-janitor.ts` — 죽은 확인 결과 정리
- `presets/` — 기본 제공 프리셋(postgres, redis, minio, openresty, tor)
- `runtime/` — 프로바이더 런타임 계약
- `types.ts` — 공개 타입
:::

## 두 가지 선언 계층 {#two-layers-of-declaration}

| 계층 | 선언 대상 | 위치 |
| ---- | --------- | ---- |
| **에코시스템(Ecosystem)** | 전체 프로젝트에 존재하는 서비스 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **앱(App)** | 이 특정 애플리케이션에 필요한 항목 | `config/default.json` → `omnitron: { ... }` |

에코시스템 계층은 "포트 5432에서 이러한 데이터베이스들과 함께 Postgres를 실행한다"고 선언하고, 앱 계층은 "이러한 환경 변수로 `main` 데이터베이스에 접근해야 한다"고 선언합니다. 리졸버(resolver)가 이 둘을 서로 연결합니다.

## 인프라 소유권 {#infrastructure-ownership}

의존성 검색은 애플리케이션이 무엇을 필요로 하는지에 답합니다. 하지만 모든 노드에 해당 의존성을 프로비저닝하거나 마이그레이션을 실행할 권한을 부여하지는 않습니다. 스택의 `infrastructureOwnership`이 그 책임을 선언합니다:

| 모드 | 책임 |
| --- | --- |
| `stack` (기본값) | 스택이 검색된 요구 사항을 인프라 선언과 병합하고, 서비스를 프로비저닝하며, 마이그레이션을 소유합니다 |
| `controller` | 생성된 로컬 노드 할당이 컨트롤러에서 제공한 연결 설정을 사용하여 애플리케이션을 시작합니다. 해당 `managedOrigin`이 원본 프로젝트/스택을 식별합니다 |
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

컨트롤러는 원본 스택의 인프라에 대한 책임을 유지합니다. 노드 할당을 재시작할 때 애플리케이션 요구 사항을 새로운 `sample/deployed` 컨테이너로 재해석하거나, 기본 데이터베이스/Redis 엔드포인트로 대체하거나, 마이그레이션을 다시 실행해서는 안 됩니다. 생성된 할당은 확인된 애플리케이션 구성과 명시적 원본 바인딩을 유지합니다. 이는 Omnitron의 프로비저닝 및 마이그레이션 단계에 적용되며, 애플리케이션이 소유한 시작 훅은 여전히 애플리케이션 자체 구성을 따르므로 동일한 소유권 정책을 준수해야 합니다.

비소유 모드는 컨트롤러의 원격/클러스터 스택이 아닌 로컬 애플리케이션 할당에만 적용됩니다. 비소유 모드는 스택 수준의 인프라 선언과 `serviceOverrides`를 거부하고 다른 스택에 속한 에코시스템 기본값을 무시하므로, 애플리케이션 연결을 명시적으로 제공해야 합니다. 소유 스택의 경우 일부 의존성만 외부 서비스일 때 서비스별 외부 오버라이드를 계속 사용할 수 있습니다. 소유권 진단은 이러한 경우를 사용할 수 없는 Docker 데몬과 구분합니다. 엔드포인트 도달 가능성, 자격 증명 및 스키마가 적절한 점검을 통해 검증될 때까지 외부 준비 상태는 **unknown**으로 유지됩니다. 프로비저닝을 건너뛰었다고 해서 데이터베이스가 준비되었다는 증거가 되지는 않습니다.

스택이 비소유 상태로 전환되면 소유권 새로 고침이 더 이상 필요하지 않은 인프로세스 모니터를 해제할 수 있습니다. 이때 컨테이너를 중지 또는 제거하거나, 볼륨을 변경하거나, 마이그레이션을 실행하지는 않습니다. `managedOrigin`은 있지만 명시적 소유권 모드가 없는 레거시 할당은 마이그레이션될 때까지 Fail-Closed(안전 차단) 상태로 실패합니다. 바인딩되지 않은 이전 버전의 생성된 구성은 이름만으로는 식별할 수 없으며, 감사를 거친 원본 바인딩과 호환되는 런타임이 필요합니다. 새 생성기는 실행 중인 노드를 소급하여 수정하지 않습니다.

`--keep-infrastructure`를 사용한 유지보수 중지 또한 지속적인 보존 정책을 유지합니다. 검토된 보존 시작은 프로비저닝이나 설정 및 마이그레이션 재실행 없이 기존 네이티브 리소스를 다시 확인합니다. 일반 시작과 자동 시작으로는 해당 정책을 우회할 수 없습니다. 유지된 릴리스를 재개할 때는 [보존 시작 검토](./cli.md#restart-with-preserved-infrastructure)를 따르세요. 변경이 의도된 경우에만 별도로 검토된 조정(reconciliation)을 선택하세요.

## 준비 상태에는 필수 서비스 설정이 포함됩니다 {#readiness-includes-required-service-setup}

실행 중인 컨테이너, 성공한 네이티브 상태 프로브, 그리고 완료된 서비스 설정은 각각 별개의 사실입니다. Omnitron은 이 세 가지를 모두 유지합니다. `postProvision`이 있는 프리셋은 인프라가 준비 상태가 되기 전에 반드시 성공적으로 완료되어야 합니다. PostgreSQL 데이터베이스 생성 및 필수 확장 설치, 그리고 익명 접근이 비활성화된 MinIO 버킷 생성은 필수 설정입니다. 부분적 성공만으로는 스택이 준비 상태를 보고할 수 없으며, 진단 정보에서 실패한 선언을 식별합니다.

설정 상태와 이유를 확인하려면 `omnitron infra status --stack <project>/<stack>` 또는 `omnitron stack status <project> <stack>`을 사용하세요. 콘솔에서도 컨테이너 및 스택 인프라 화면에서 동일한 근거를 보여줍니다. Docker 상태 열은 네이티브 프로브 결과로 유지되므로 실패한 설정 옆에 `healthy`가 표시될 수 있습니다. `pending`은 설정이 아직 완료되지 않았음을 의미하고, `ready`는 관찰된 컨테이너 세대에 대해 설정이 완료되었음을 확인하며, `failed`는 실패 이유를 포함합니다. 설정 관찰 결과가 없는 상태는 **검증되지 않음(not verified)**입니다. 이전 버전의 데몬이나 네이티브 전용 목록만으로는 설정 성공 여부를 증명할 수 없습니다. 로컬 데몬을 사용할 수 없는 경우 범위가 지정되지 않은 `infra status`는 네이티브 전용 데이터로 레이블을 지정합니다.

`--stack`을 지정하지 않으면 인벤토리는 현재 머신을 대상으로 합니다. `--stack example/dev`를 지정하면 컨트롤러가 공개 프로젝트와 스택을 확인한 다음, 등록된 소유권 레이블을 기준으로 로컬 컨테이너를 선택합니다. 원격 또는 클러스터 스택의 경우 응답은 해당 노드들로부터 옵니다. 서비스가 0개라고 보고한 노드는 인벤토리를 보고하지 않은 노드와 별도로 식별됩니다. 노드별 수집이 불완전하면 0이 아닌 종료 코드를 반환하며 응답한 노드의 행은 유지합니다. 컨트롤러가 요청된 스택을 확인할 수 없으면 명령은 실패를 보고합니다.

실패한 설정은 네이티브 상태가 허용하는 동안 제한된 백오프로 재시도됩니다. 이때 정상 작동 중인 컨테이너를 재시작하지는 않습니다. 새로운 컨테이너 ID, 재시작 시간 또는 변경된 설정 선언은 이전 확인 결과를 무효화합니다. 백엔드 핸드오프는 관찰 결과를 유지하며, 네이티브 폴링이 실패한 설정 상태를 지울 수 없습니다. 롤백 이후 이전 버전의 백엔드는 이러한 새로운 설정 진단을 강제하지 않습니다.

커스텀 프리셋 훅은 멱등성(idempotent)을 가져야 하며 필수 단계가 실패할 경우 예외를 던져야 합니다. PostgreSQL 확장은 선택한 이미지 내에 존재해야 합니다. MinIO 설정 재시도는 이전 구성으로 생성된 버킷에 대해서도 `anonymous=none`을 복원합니다. 설정 오류는 Titan 진단을 사용하며 텍스트 길이를 제한하기 전에 알려진 서비스 자격 증명을 마스킹합니다. 인프라 준비 상태 결과가 애플리케이션 스키마 마이그레이션, 외부 서비스 또는 종단 간 애플리케이션 상태를 보증하는 것은 아니며, 이에 대해서는 별도의 점검이 수행됩니다.

네이티브 회귀 검사 `node test/runtime/preset-readiness.mjs dist`(빌드 후 `apps/omnitron`에서 실행)를 실행하려면 캐시된 PostgreSQL 및 MinIO 프리셋 이미지가 필요합니다. 이 검사는 네트워크나 게시된 포트 없이 제한된 CPU/메모리와 메모리 기반 데이터를 사용하는 프라이빗 컨테이너만 생성하며, 완료 후 해당 컨테이너들을 정확히 제거합니다.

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

항목별로 두 가지 형식이 지원됩니다:

- **프리셋 약식(Preset shorthand)** — `{ preset: 'postgres', config?: {...} }`. 프리셋 레지스트리가 전체 `IServiceRequirement`로 확장합니다.
- **전체 요구 사항(Full requirement)** — 커스텀 서비스를 위한 직접적인 `IServiceRequirement` 객체입니다.

### 기본 제공 프리셋 {#built-in-presets}

| 프리셋 | 유형 | 기본 포트 | 비고 |
| ------ | ---- | --------- | ---- |
| `postgres` | 데이터베이스 | `5432` | 확장, 데이터베이스, 버전 구성 가능 |
| `redis` | 캐시 | `6379` | maxmemory 정책 구성 가능 |
| `minio` | 스토리지 | `9000` (API), `9001` (콘솔) | 버킷, 할당량, 공개/비공개 설정 |
| `openresty` | 게이트웨이 | `8080` | `configDir` 마운트, 핫 리로드 가능한 Lua |
| `tor` | 데몬 | 구성 가능 | 히든 서비스 지원 |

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

각 앱의 `config/default.json`에서:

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

리졸버는 이를 에코시스템 수준의 선언과 병합하여 앱별 환경 변수 주입을 생성합니다.

### 약식 불리언 {#shorthand-booleans}

| 선언 | 효과 |
| ---- | ---- |
| `"database": true` | 공유 Postgres에 이 앱을 위한 데이터베이스 하나를 자동 생성하고 `DATABASE_URL`을 주입합니다 |
| `"database": { "dialect": "mysql" }` | 방언(dialect) 힌트입니다(프리셋 아키텍처는 대안을 지원하지만 현재는 `postgres`만 기본 제공됩니다) |
| `"redis": true` | 공유 Redis 컨테이너에서 Redis DB 인덱스를 자동 할당하고 `REDIS_URL`을 주입합니다 |
| `"s3": true` | 공유 MinIO의 기본 버킷입니다(`image` / `docker.image`로 고정하지 않으면 기본 제공 MinIO Dockerfile에서 빌드됨) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 할당량이 있는 명명된 버킷입니다 |

`database.dedicated`와 `redis.dedicated`는 향후 호환성을 위해 TypeScript 인터페이스에 존재하지만 리졸버에서 **읽지 않습니다**. 스택의 모든 앱은 하나의 PostgreSQL 컨테이너(별도 데이터베이스)와 하나의 Redis 컨테이너(별도 DB 인덱스)를 공유합니다. 앱에 격리된 서버가 필요한 경우 별도의 스택이나 명시적인 `serviceOverrides.external` 호스트를 사용하세요.

### 커스텀 인프라 {#custom-infrastructure}

프리셋 이상의 인프라가 필요한 앱의 경우, `infrastructure: { <name>: {...} }` 아래에 전체 `IServiceRequirement`를 선언하세요.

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

`env` 값은 세 가지 템플릿 자리 표시자를 지원합니다:

| 템플릿 | 확인 결과 |
| ------ | --------- |
| `${host}` | 프로비저너가 확인한 호스트 이름 / IP |
| `${port:<name>}` | 지정된 포트 이름에 대해 확인된 포트 |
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

앱은 시작 시 리터럴 값인 `SEARCH_URL=http://localhost:9200`과 `SEARCH_API_KEY=<decrypted value>`를 받습니다.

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

스택 수준에서 또는 환경 변수를 통해 `networkMode`를 설정하면 리졸버가 일치하는 변형을 선택합니다.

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

**인프라 게이트**(`infrastructure-gate.ts`)는 모든 `critical: true` 서비스가 정상 상태가 될 때까지 앱 시작을 차단합니다. 비핵심 서비스는 최선형(best-effort)으로 처리됩니다.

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

`IServiceOverride` 형식:

- `external: { host, ports }` — 프로비저닝을 비활성화하고 기존 서버를 가리킵니다.
- `docker: { ... }` — Docker 구성을 오버라이드합니다.
- `bareMetal: { ... }` — 베어메탈 구성을 오버라이드합니다.
- `disabled: true` — 이 스택에서 해당 서비스를 완전히 건너뜁니다.

`<appName>/<serviceName>` 키를 사용하여 오버라이드의 범위를 앱 단위로 지정할 수도 있습니다:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 프로바이더 {#docker-provider}

Docker는 `dev` / `test` 스택의 기본 프로바이더입니다. 이 프로바이더는 다음 작업을 수행합니다:

1. 이미지를 풀(pull)합니다(로컬에 없는 경우).
2. 컨테이너 네트워크가 없으면 생성합니다.
3. 선언된 포트 / 볼륨 / 환경 변수를 적용해 컨테이너를 시작합니다.
4. healthy 상태가 되거나 `startupTimeout`에 도달할 때까지 Docker의 헬스체크를 폴링합니다.
5. 리졸버에 `ContainerState`를 보고합니다.

컨테이너 수명 주기는 주기적으로 조정(reconcile)됩니다. 프로바이더는 선언된 서비스가 실행 중인 컨테이너와 일치하는지 정기적으로 확인합니다. 드리프트(drift)가 발생한 컨테이너는 재시작되고, 고아 상태가 된 컨테이너는 제거됩니다.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

참고로 `volumes`는 배열이 아니라 **맵**(`name → path | spec`)이며, 컨테이너 환경 변수는 `env`가 아니라 `environment`입니다. `privileged` 또는 `capabilities` 필드는 제공되지 않습니다.

### 컨테이너 리소스 제한 {#container-resource-limits}

`docker.resources`는 동일한 할당자(allocator)를 통해 서비스 컨테이너와 Docker 애플리케이션에 모두 적용됩니다:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

메모리 크기는 Docker의 이진 단위(binary units)를 사용합니다. 양수인 RAM 제한 또는 예약(reservation)은 최소 6 MiB 이상이어야 하며, 예약 값은 0이 아닌 하드 제한(hard limit)을 초과할 수 없습니다. 예약 값은 하드 상한이 아니라 소프트 목표치입니다. 메모리 또는 CPU가 0이면 해당 제한이 제거되며, 스왑(swap)을 구성하지는 않습니다. CPU 값은 유한하고 음수가 아니어야 하며 나노 CPU 단위로 정확하게 표현할 수 있어야 합니다. 공유 메모리 크기가 0이면 Docker의 기본값이 선택됩니다. 최상위 `docker.shmSize`가 있으면 `docker.resources.shmSize`를 재정의합니다.

검증은 네트워크, 볼륨 또는 컨테이너를 생성하기 전에 실행됩니다. 생성 후 Omnitron은 CPU 할당량 재정의(CPU-quota overrides)를 포함한 실제 Docker `HostConfig`를 확인합니다. 원하는 사양(desired-spec) 레이블만으로는 제한이 실제로 적용되었는지 증명할 수 없기 때문입니다. 이와 동일한 관찰 결과가 인프라 조정(reconciliation)과 핸드오프 인수(handoff adoption)에도 반영됩니다.

**기존 배포 환경:** 이전 버전에서는 리소스 선언을 유지하면서도 Docker에 전달하지 않는 경우가 있었습니다. 이제 조정 과정에서 스테이트풀(stateful) 서비스를 포함하여 이러한 컨테이너들을 재생성이 필요한 대상으로 보고합니다. 유지보수 작업 시간 전에 실행 계획, 명명된 볼륨(named volumes), 이미지 고정(pin) 및 실제 제한 값을 점검하세요. 백엔드 핸드오프는 불일치하는 인프라를 조용히 수용하는 대신 거부해야 하며, 재생성이 필요한 경우 교체되는 컨테이너 ID가 예상됩니다. 기존 명명된 볼륨은 재사용되지만, 컨테이너 교체 중에는 서비스가 중단됩니다.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

명명된 볼륨(named volume)은 필요할 때 생성되며 컨테이너가 재시작되어도 유지됩니다. 바인드 마운트(bind mount)는 호스트 경로에서 데이터를 있는 그대로 읽습니다.

## 베어메탈 프로바이더 {#bare-metal-provider}

`prod` 스택(또는 Docker를 사용하지 않으려는 모든 환경)에는 베어메탈 프로비저닝 힌트를 선언합니다. 이 힌트는 대상 호스트에서 서비스를 설치, 탐색 및 검증하는 방법을 Omnitron에 알려줍니다:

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

직접 관리하지 않는 외부 호스트의 경우 `external: { host, ports }`가 포함된 스택 `serviceOverride`(아래 참조)를 사용하는 것이 좋습니다. 이 설정은 프로비저닝을 비활성화하고 연결만 구성합니다.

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

여기에는 별도의 서비스 디스커버리 계층(`consul` / `k8s` 프로바이더 등)이 없으며, 베어메탈 구성은 설치 방식과 디스크 상의 레이아웃을 기술합니다. 실제 외부 엔드포인트는 `serviceOverrides.external`을 통해 연결됩니다.

### 호스트 패키지 추적 {#tracking-host-packages}

호스트 의존성은 해당 패키지를 사용하는 베어메탈 변형(variant) 아래에 선언합니다. 예를 들어, 시스템 Tor 프록시를 사용하는 서비스는 호스트 배포판의 안정(stable) 릴리스를 추적할 수 있습니다.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

선택적 HTTPS 리포지토리는 해당 리포지토리의 `<VERSION_CODENAME>/main` 바이너리 채널을 선택합니다. 노드에 범위가 지정된(scoped) `Signed-By` 키와 함께 구성하세요. 리포지토리가 지정되지 않으면 호스트의 APT 정책이 후보 패키지를 선택합니다. `Requires=tor@default.service`와 같은 systemd 의존성은 서비스의 시작 순서를 지정할 뿐 패키지 버전 제약을 포함하지 않습니다.

`omnitron infra inspect <project>/<stack>`는 로컬 인덱스를 읽어 설치된 버전과 후보 버전, 패키지 고정(hold) 상태 및 소스 불일치를 보고합니다. 관리자는 Console의 **Stacks → Diagnose → Inspect hosts**에서도 동일한 근거를 확인할 수 있습니다. 스택 프로비저닝은 버전을 확인하기 전에 권한이 없는 비공개 `0700` APT 상태 디렉터리에서 패키지 목록을 새로 고칩니다. 미리 보기에는 새로운 전이적 의존성(transitive dependencies)이 나열됩니다. 프로비저닝은 선택 결과를 다시 확인하며 패키지 제거, 다운그레이드, 다른 설치된 패키지의 변경 또는 의존성 집합 변경을 거부합니다. 패키지 메인테이너 스크립트가 서비스를 재시작할 수 있으므로 운영 중 업그레이드는 유지보수 시간대에 검토하세요. 패키지 검사는 점검(inspection) 및 프로비저닝 시에 실행됩니다. 배포 사이에 업데이트가 필요한 경우 호스트에 예약된 패치 유지보수를 구성하세요.

배포판 패키지 대신 검증된 아카이브 형태로 제공되는 베어메탈 서비스의 경우 `binaryRelease`(`name`, `version`, `executables`, 그리고 `url`, `sha256` 및 선택적 `directory`를 포함하는 아키텍처별 `archives[arch]`)를 선언합니다. 프로비저닝은 호스트의 Python 3.9+ 검증기를 사용하여 아카이브 다이제스트를 검증하고 `/opt/omnitron/binaries/<name>/<version>` 아래에 실행 파일을 추출합니다.

Docker `tor` 프리셋은 별도의 패키지 수명 주기를 가집니다. Alpine 3.24 엔트리포인트는 컨테이너에 이미 패키지가 설치되어 있는 경우를 포함해 시작 시점에 stable 브랜치에서 Tor를 확인하고 가져옵니다. 실행 중인 프로세스는 재시작되기 전까지 현재 바이너리를 유지합니다. 시스템 프록시와 어니언 게이트웨이(onion gateway)는 독립적으로 점검하세요.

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` 및 `omnitron infra ps` 명령이 이 정보를 출력합니다.

상태(health)는 컨테이너가 `running` 상태일 때만 현재 Docker 프로브 결과로 보고됩니다. 중지됨(stopped), 일시 중지됨(paused) 또는 재시작 중(restarting)인 컨테이너는 수명 주기 상태와 `health: none`을 보고하며, 이전 실행에서 저장된 Docker 프로브 결과는 현재 판정으로 재사용되지 않습니다. 종료 실패, OOM 킬(kill) 및 해당 원인은 `error`에서 계속 확인할 수 있습니다. 이 동일한 측정값이 CLI, Console 및 토폴로지에 전달됩니다.

## 조정 루프 {#reconcile-loop}

데몬 내부에서 주기적인 조정자(reconciler)가 실행됩니다:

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

조정자는 30초마다 실행되며, 요청 시(`omnitron infra up` / `infra down`)에도 즉시 실행됩니다.

### 변경된 선언 적용 {#applying-changed-declarations}

프로젝트의 구성을 다시 읽은 후 중지되었거나 실패한 스택을 시작하면 현재 인프라 선언을 다시 해석(resolve)합니다. 로컬 매니저와 수신 노드는 동일한 프로비저닝 경로를 통해 이 계획을 적용합니다. 기존 옵저버는 재사용되며, 최초 선언은 영구 캐시로 남지 않습니다. 이미 실행 중인 스택을 시작하는 작업은 멱등성(idempotent)을 유지하며 구성 변경 사항을 배포하지 않습니다.

이미지, 환경 변수, 마운트, 명령어 또는 네이티브 헬스 체크가 변경되면 일반적인 사양 조정을 거칩니다. 영향을 받는 컨테이너만 재생성되며, 변경되지 않은 서비스는 네이티브 식별자를 그대로 유지합니다. 명명된 볼륨(named volume)은 제자리에 유지됩니다. 컨테이너 사양이 변경되지 않았더라도 데이터베이스나 버킷 설정을 변경하면 이전 준비 상태(readiness) 결과가 무효화되며, 필수 설정(required setup)이 다시 성공해야 합니다. 컨테이너 교체는 영향을 받는 서비스를 중단시킬 수 있으므로, 변경된 선언을 적용하기 전에 중단 일정을 계획하고 데이터 및 스키마 호환성을 검증하세요.

이전 정의를 교체하기 전에 전체 후보 구성이 먼저 해석됩니다. 진행 중이던 이전 상태 검사(health sweep), 네이티브 조정 및 엔드포인트 정리가 먼저 드레인(drain)됩니다. 동시 실행되는 프로비저닝, 중지, 소유권 갱신 또는 백엔드 핸드오프는 동일한 스택에 대해 충돌하는 작업을 조용히 승인할 수 없습니다. 재시도가 실패하면 진단 및 재시도를 위해 옵저버와 수락된 원하는 상태(desired state)를 유지합니다. 해석이 유효하지 않으면 이전 정의가 그대로 유지됩니다.

선언을 제거하면 해당 옵저버가 해제되지만, 컨테이너나 해당 데이터가 삭제되지는 **않습니다**. 명시적인 제거를 위해서는 스택이 소유한 리소스에 대해 일반적인 검토된 중지 경로를 거쳐야 합니다. 모니터링 전용 소유권 갱신 역시 분리되어 있으며, 유지되는 컨테이너의 사양을 변경할 수 없습니다.

빌드 후 `apps/omnitron`에서 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`을 실행하면 네이티브 재구성, 멱등적 재시도, 그리고 유지된 볼륨 센티널(retained volume sentinel)을 이용한 검토된 중지/시작을 테스트할 수 있습니다. 이 픽스처는 캐시된 `alpine:3.24` 기반의 격리된 컨테이너 두 개를 사용하며, 포트를 게시하지 않고, 검증 후 자체 컨테이너와 임시 볼륨만 제거합니다.

### 중지한 컨테이너가 다시 시작되는 현상 {#a-container-you-stopped-comes-back}

이 동작은 운영자가 가장 먼저 마주치게 되며 다른 현상으로 오해하기 쉽습니다. **선언된 서비스가 실행 중이지 않으면 한 틱(tick) 이내에 다시 시작됩니다.** 즉, `docker stop`으로 중지한 지 최대 30초 후에 중지가 취소된 것처럼 보입니다. 이때 데몬은 `Service not running — auto-restarting` 로그를 기록합니다.

인프라 장애를 재현해 보기 전에 이 점을 알아두면 좋습니다. `docker stop sample-dev-redis`는 서비스를 계속 중지 상태로 유지하는 것이 아니라 다음 조정 틱까지만 지속됩니다. 컨테이너 자체의 `RestartCount`는 `0`으로 유지되고(Docker가 재시작한 것이 아님) `StartedAt`만 갱신되므로, 이를 통해 Docker 재시작 정책과 구분할 수 있습니다. 서비스를 계속 중지 상태로 유지하려면 `omnitron infra down`을 통해 중지하거나(이는 조정자가 수정하는 드리프트가 아니라 선언된 의도입니다), 데몬이 관리하지 않는 일회용 컨테이너를 실행하세요.

### 재시도를 중단하는 조건 {#when-it-stops-trying}

재시작에 실패하면 30초에서 시작해 최대 15분까지 두 배씩 증가하는 지수 백오프(exponential backoff)에 들어갑니다. 실행 중인 **비정상(unhealthy)** 컨테이너의 복구에도 동일한 지연 시간이 사용되며, 새 컨테이너가 정상 상태가 되지 않은 상태에서 생성에 성공한 경우를 포함한 모든 재생성 시도가 횟수에 계산됩니다. `starting` 상태, 알 수 없는 상태(unknown health) 및 단순 생성 호출 성공만으로는 복구가 완료된 것으로 간주하지 않습니다. 실패한 필수 설정이 없고 `healthy`로 관찰되거나(또는 네이티브 프로브를 선언하지 않은) 실행 중인 컨테이너는 해당 지연 시간을 초기화합니다. 백오프 상태는 데몬의 진단 로그에 계속 표시됩니다.

비정상 상태 복구에는 다음 조건이 모두 필요합니다:

- 동일한 전체 컨테이너 ID와 `StartedAt`에 대해 서로 다른 완료된 실패 Docker 프로브 결과(캐시된 단일 결과를 다시 읽는 것은 추가 실패로 계산되지 않음)
- 해당 비정상 인스턴스(incarnation)의 첫 번째 유효한 관찰 시점으로부터 최소 60초가 경과했으며, 그 기한 시점 또는 이후에 새로운 실패가 발생함
- 마지막 프로브가 60초 이내의 것이며 미래 시점이거나 현재 컨테이너 시작 이전 시점이 아님. 네이티브 근거가 누락되었거나 유효하지 않으면 컨테이너를 그대로 두고 복구가 대기 중인 이유를 로그에 기록함
- 제거 직전에 재시도 지연 시간이 만료되었고 최신 네이티브 점검이 수행됨. 컨테이너가 복구, 재시작 또는 교체된 경우 해당 제거 결정을 취소함

Docker 자체의 `restarting` 상태는 네이티브 재시작 정책에 맡깁니다. 자동 상태 복구와 일반 프로비저닝은 동일한 컨테이너별 변경 잠금(mutation lock)을 사용하며, 둘 다 모니터링 소유권이 핸드오프되기 전에 드레인됩니다. 일치하는 Omnitron 할당 레이블이 있는 정확한 네이티브 ID만 제거할 수 있습니다. 프로브 명령 출력은 `healthCheck`에서 제외되며, 메타데이터에는 완료 시간과 종료 코드만 포함되므로 명령 출력이 이 진단 필드를 통해 유출되지 않습니다.

백엔드 핸드오프는 네이티브 실패 근거와 재시도 지연 시간을 유지합니다. 이전 스냅샷을 가져오면 새로운 확인 창(confirmation window)이 시작됩니다. 과거 폴링 횟수로는 서로 다른 실패를 입증할 수 없기 때문입니다. 이전 백엔드로 롤백하면 해당 버전의 복구 정책이 복원되며, 최신 버전의 안전 보장은 유지되지 않습니다.

Docker의 실제 프로브 타임스탬프와 유예 시간 경과를 검증하려면 빌드 후 `apps/omnitron`에서 `node test/runtime/native-health-recovery.mjs dist`를 실행하세요. 이 테스트는 네트워크, 포트 및 볼륨 없이 0.25 CPU와 32 MiB 메모리를 가진 일회용 컨테이너 하나에 캐시된 `alpine:3.24` 이미지를 사용합니다. 최소 60초 동안 실제 실패와 복구를 관찰한 뒤 자체 컨테이너만 제거합니다.

## 팬텀 엔드포인트 정리기 {#phantom-endpoint-janitor}

충돌하거나 제거된 앱은 상태 저장소(state store)에 오래된 환경 변수 주입(env injection)을 남깁니다. 팬텀 정리기(phantom janitor)는 이를 정리합니다:

- 제거된 앱에서만 참조되는 엔드포인트 → 팬텀(phantom)으로 표시됩니다.
- 보존 기간(retention window)이 지난 팬텀 엔드포인트는 상태 저장소에서 삭제됩니다.
- 명시적으로 요청하지 않는 한 기반 Docker 컨테이너는 제거되지 않습니다(운영자가 데이터를 보관하려 할 수 있기 때문입니다).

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

`:` 앞의 문자열은 템플릿에서 사용되는 논리적 이름이며, `{ secret: 'X' }`는 데몬의 암호화된 시크릿 저장소(`omnitron secret set X ...`)에 있는 키를 참조합니다. 시크릿은 **주입 시점에** 해석되며, 디스크에 기록되지 않습니다.

## 서비스별 상태 확인 {#health-checks-per-service}

상태 확인(health check)은 중첩된 프로브 블록 집합이 아니라 단일 판별 `{ type, target }` 쌍으로 정의됩니다.

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

프로브 유형은 `http`, `tcp`, `command`, `jsonrpc`(블록체인 데몬용)의 네 가지입니다. 인프라 게이트는 이를 사용해 의존 앱의 시작 게이트를 해제할 시점을 결정합니다.

## API 게이트웨이 연동 {#api-gateway-integration}

프리셋 또는 커스텀 방식으로 `gateway`가 구성되면 Omnitron은 `configDir`의 설정과 자동 생성된 업스트림 맵을 결합해 OpenResty 설정을 구체화합니다. 이 작업은 `gateway-generator.ts`가 수행합니다.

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

즉, 앱 프로세스의 포트가 바뀌더라도 운영자가 작성한 nginx 설정은 변경되지 않으며, 생성된 업스트림 맵이 항상 현재 위치를 가리키게 됩니다. 로컬 Unix 도메인 소켓으로 라우팅할 때는 `GATEWAY_UPSTREAM_TRANSPORT=unix`를 설정하세요. Omnitron은 TCP 업스트림에 필요한 경우에만 조건부 호스트 TCP 방화벽 규칙을 엽니다.

## 호스트 소유 퍼블릭 인그레스 {#host-owned-public-ingress}

멀티 테넌트 프로덕션 Linux 호스트의 경우, `OmnitronInfra`는 애플리케이션 스택 및 데몬 재시작과 독립적으로 하나의 퍼블릭 OpenResty 컨테이너를 소유합니다. 이 컨테이너에는 전용 `omnitron.host-ingress.*` 레이블이 부여되며, 스택 해체나 일반 `infra down` 명령의 대상이 되지 않도록 `omnitron.managed`, 프로젝트, 스택 레이블은 의도적으로 제외됩니다. 상태 정보와 비공개 불변 인증서 스냅샷은 `~/.omnitron/host-ingress`에 저장되며(제한된 권한으로 백업 필요), 게시는 `@sha256:...` 다이제스트로 고정된 이미지에 대해 `--pull never`, Linux `flock` 잠금, 그리고 제한된 컨테이너 리소스 상한(`1` 워커, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs)을 사용하여 수행됩니다.

호스트를 한 번 구성합니다(구성 후에는 설정을 변경할 수 없으며, 제어 리스너는 `127.0.0.1`에만 바인딩됩니다).

```bash
omnitron --json infra ingress configure host.json
```

`host.json`은 `image`(`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot`, `proxyPolicy`(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 또는 `{ "mode": "direct", "trustedCidrs": [] }`)를 지정합니다. 알 수 없는 HTTP 호스트와 알 수 없는 TLS SNI는 거부됩니다.

애플리케이션은 전체 `(project, stack, app)` 소유자 튜플을 키로 하는 compare-and-swap 세대(generation)를 통해 라우트를 게시합니다(`expectedGeneration: null`은 최초 게시 시에만 사용되며, 업스트림은 리터럴 `127.0.0.1` 또는 `::1`로 제한되고, `maxBodyBytes`의 기본값은 `16 MiB`이며 `1–128 MiB` 범위로 제한됩니다).

| 명령어 | 동작 |
| ------ | ---- |
| `omnitron --json infra ingress status` | 읽기 전용 상태 조회: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 읽기 전용 승인 검사(소유권, 예약 포트, 스키마, 인증서 SAN/키 일치 확인; `nativeConfigValidated: false` 보고) |
| `omnitron --json infra ingress validate <manifest>` | `current`를 변경하지 않고 불변 스테이징 및 실제 `nginx -t` 실행(`nativeConfigValidated: true`, `ownerRevision` 반환) |
| `omnitron --json infra ingress apply <manifest>` | 원자적 심볼릭 링크 게시 및 루프백 세대 승인(`preparedOwnerRevision` 및 초기 레거시 `takeover` 지원) |
| `omnitron --json infra ingress remove <manifest>` | 다른 테넌트를 그대로 유지한 채 하나의 `(project, stack, app)` 소유자 제거 |
| `omnitron --json infra ingress restore <manifest>` | 다른 테넌트에 영향을 주지 않고 `expectedGeneration` + `expectedOwnerRevision`으로 보호된 상태로 단일 소유자를 `fromGeneration`으로 롤백 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 두 번째 테넌트가 합류하기 전에 초기 시퀀스-1 레거시 오리진 인계(handoff)를 롤백 |
| `omnitron --json infra ingress recover` | 크래시 이후 중단된 게시 또는 인계(takeover) 저널을 완료하거나 롤백 |

배포 중에 다른 테넌트에 영향을 주지 않고 특정 테넌트만 유지보수 모드로 전환하려면, 해당 테넌트의 도메인, TLS 및 `reservedPorts`는 그대로 유지하고 locations를 `[{ "path": "/", "deny": 503 }]`로 교체하세요(`503`, `Retry-After: 60`, `Cache-Control: no-store` 응답 제공). 앱이 소유한 호스트 네트워크 오리진에서 처음 마이그레이션하는 경우, 첫 번째 `validate`/`apply` 실행 시 `takeover` 디스크립터(`containerId`, `containerName`, `expectedLabels`, 고정된 리프 DER `certificateSha256` 프로브)를 제공하세요. `stack start --infrastructure preserve --dry-run`은 검증된 이전 대상을 `retainedIngress` 아래에서 추적합니다. 자세한 내용은 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md)를 참고하세요.

## 보존된 인프라 바인딩 {#retained-infrastructure-bindings}

레거시 호스트 소유 인프라(`postgres`, `minio`, `nominatim`)에서 스택을 마이그레이션할 때, `OmnitronRetainedBindings`(`omnitron retained-bindings`)는 양방향 Ed25519 + X25519 ECDH-ES/A256GCM 봉인(sealing)을 사용하는 명시적 수탁자(custodian) 프로토콜로 로컬 Unix 소켓 위에서 실행됩니다.

| 명령어 | 동작 |
| ------ | ---- |
| `omnitron retained-bindings identity` | 양방향 봉인을 위한 수탁자 공개 키 ID 출력 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 정확한 선언 다이제스트와 대조하여 검토된 레거시 바인딩 티켓 승인 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 승인된 바인딩 캡슐을 새 출력 파일로 봉인하거나 적용 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 이전에 승인된 바인딩 티켓 철회 |

## CLI 인터페이스 {#cli-surface}

| 명령어 | 동작 |
| ------ | ---- |
| `omnitron infra up` | 모든 인프라 프로비저닝 |
| `omnitron infra down` | 관측된 Docker ID를 기준으로 소유된 독립형 컨테이너를 중지하고 제거합니다. 볼륨은 유지됩니다. 레거시 `--volumes` 플래그는 오류를 반환합니다. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 로컬 호스트 인벤토리 또는 선택한 스택의 관측된 컨테이너 및 설정 확인 |
| `omnitron infra logs [service] [-f] [-n N]` | 컨테이너 로그 실시간 추적/조회 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 로컬 스택의 PostgreSQL 셸을 열거나 SQL을 일회성으로 실행합니다. 명령어는 클라이언트의 종료 상태 코드를 반환합니다. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 로컬 스택의 Redis 셸을 열거나 선택한 데이터베이스에서 Redis 명령을 실행합니다. |
| `omnitron infra migrate [app] [--dry-run]` | 워크스페이스 패키지 마이그레이션 스크립트를 의존성 순서대로 해석하고 실행합니다. 패키지를 미리 확인하려면 `--dry-run`을 사용하세요. |
| `omnitron infra reset --yes` | 소유된 독립형 컨테이너를 다시 생성하고 기존 볼륨을 재사용합니다. |

하나의 호스트에 여러 스택이 동일한 서비스를 실행 중인 경우, 소유 스택을 명시적으로 선택하세요. CLI는 프로젝트 및 스택 레이블을 매칭하여 조회된 컨테이너를 ID로 엽니다. 지정된 범위의 애플리케이션 데이터베이스가 없으면 명령어는 오류와 함께 종료됩니다. 원격 스택의 경우 해당 노드에서 터미널을 열어 명령을 실행하세요.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 전체 레퍼런스: [CLI / 인프라](./cli.md#infrastructure).

## 장애 유형 {#failure-modes}

| 증상 | 원인 | 해결 방법 |
| ---- | ---- | --------- |
| 앱이 "waiting for infrastructure" 상태에서 멈춤 | 필수 서비스가 비정상 상태이거나 타임아웃 발생 | `omnitron infra status`로 상태 확인 후 `startupTimeout` 상향 조정 |
| `omnitron infra up`에서 포트 충돌 보고 | 두 스택이 동일한 포트를 두고 경합함 | 스택 설정에서 `portOffsets` 사용 |
| 조정자(reconciler)가 컨테이너를 계속 재생성함 | 이미지는 변경되었으나 캐시가 오래됨 | `docker pull` 또는 `omnitron infra reset` 실행 |
| 앱에 유령 환경 변수가 남아 있음 | 이전 서비스 선언이 정리되지 않음 | Phantom janitor가 자동으로 처리함; 보존 기간이 지난 후 재실행 |
| 상태 확인은 통과하지만 앱이 연결할 수 없음 | 네트워크 방화벽 또는 Docker 네트워크 불일치 | 컨테이너가 올바른 네트워크에 연결되어 있는지 확인하고 `omnitron infra logs <service>` 점검 |

## 안티패턴 {#anti-patterns}

- **`DATABASE_URL`을 앱 코드에 하드코딩하기.** 이 서브시스템의 핵심 목적은 이를 자동으로 주입하는 것입니다. `process.env.DATABASE_URL`을 읽어서 사용하세요.
- **필수 서비스에서 `critical: true`를 생략하기.** 이 설정이 없으면 데이터베이스가 준비되기 전에 앱이 시작되어 즉시 비정상 종료됩니다. 기본값이 `true`이므로 그대로 두세요.
- **DB 오프셋 없이 dev와 staging 간에 `redis` 인스턴스를 공유하기.** 키스페이스가 충돌합니다. `portOffsets`와 `redisDbOffset`을 사용하세요.
- **데이터베이스를 초기화하기 위해 컨테이너 재설정(reset) 사용하기.** 재설정은 명명된 볼륨을 그대로 유지합니다. 내용을 변경하려면 데이터베이스 자체의 검토된 유지보수 절차를 사용하세요.
- **환경 변수 템플릿에 시크릿을 리터럴 값으로 직접 삽입하기.** `${secret:X}` 템플릿을 사용하세요. 데몬이 주입 시점에 이를 복호화합니다.
- **해석기(resolver)를 우회하고 Docker Compose 파일을 수동으로 작성하기.** `omnitron.config.ts`와의 구성 불일치로 인해 조정자가 반복적으로 컨테이너를 재조정(thrashing)하게 됩니다.

## 프로비저닝 전 준비 상태 점검 {#readiness-before-provisioning}

환경을 시작하기 전에 `omnitron stack diagnose <project> <stack>` 또는 **Stacks → Diagnose**를 사용하세요. 이는 애플리케이션 훅을 dry-run으로 실행하는 것이 아니라 현재 상태를 관찰하는 기능입니다. 포트를 예약하거나 새 소유자를 등록하지 않으면서 프로비저닝과 동일한 해석기(resolver)를 사용해 로컬 인프라 계획을 해석합니다.

자동으로 추론된 데이터베이스 및 버킷 요구 사항은 명시적인 포트 또는 자격 증명 재정의(override)가 있어도 유지됩니다. 동일한 컨테이너에 대해 선언이 충돌하는 경우 첫 번째 애플리케이션의 사양을 조용히 선택하는 대신 계획을 거부합니다. 잘못된 서비스 프리셋이 지정되면 다른 레거시 계획으로 폴백하지 않고 해석 단계에서 실패합니다. 지원 범위는 [Console 준비 상태 보고서](./console.md#stacks)를, 자동화 연동은 [CLI 종료 코드](./cli.md#stack-management)를 참고하세요.

## 참고 항목 {#see-also}

- [구성](./configuration.md) — `infrastructure: { ... }`가 정의되는 위치
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronInfra` 메서드
- [아키텍처](./architecture.md#infrastructure-subsystem) — 시스템 내 위치
