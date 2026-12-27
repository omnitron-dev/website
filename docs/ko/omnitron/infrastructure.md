---
sidebar_position: 8
id: "ko/omnitron/infrastructure"
slug: "/ko/docs/omnitron/infrastructure"
title: "인프라"
description: "Postgres / Redis / S3 / 사용자 정의 컨테이너의 선언적 프로비저닝을 다룹니다."
locale: "ko"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# 인프라 {#infrastructure}

Omnitron은 인프라를 **애플리케이션의 선언적 종속성(declarative dependencies)**으로 취급합니다. 앱이 필요한 대상(Postgres 데이터베이스, Redis 인스턴스, 사용자 정의 블록체인 데몬 등 무엇이든)을 선언하면, 소유 스택이 누락된 서비스를 프로비저닝하고 연결 매개변수를 해석하여 앱 시작 시 주입합니다. 노드 할당이나 외부에서 관리되는 스택은 해당 서비스의 또 다른 복사본을 프로비저닝하지 않고 명시적 연결 설정을 사용합니다.

배치와 바인딩을 검사하려면 [토폴로지 워크스페이스](./topology.md)를 사용하세요. 노드 간 복구, 리소스 인식 배치 및 데이터 복구는 [컨트롤 플레인 설계](./resilient-control-plane.md)를 따르며, 컨테이너를 단독으로 프로비저닝하는 것만으로는 이러한 보장이 구현되지 않습니다.

`apps/omnitron/src/infrastructure/` 기준으로 검증됨:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 오케스트레이터 서비스
- `service-resolver.ts` — 스택별로 적절한 프로바이더 선택
- `container-runtime.ts` — Docker 프로바이더
- `stack-infra-manager.ts` — 스택별 라이프사이클
- `server-registry.ts` — 베어메탈 연결 레지스트리
- `config-normalizer.ts` — 스키마 검증
- `host-ingress.service.ts` — 공유 호스트 인그레스 라이프사이클
- `host-ingress-config.ts` — 호스트 게이트웨이 구성
- `infrastructure-gate.ts` — 준비 상태 장벽(종속성이 정상 상태가 될 때까지 앱 시작 차단)
- `phantom-endpoint-janitor.ts` — 유효하지 않은 해석 결과 정리
- `presets/` — 내장 프리셋 (postgres, redis, minio, openresty, tor)
- `runtime/` — 프로바이더 런타임 계약
- `types.ts` — 공개 타입
:::

## 선언의 두 가지 계층 {#two-layers-of-declaration}

| 계층 | 선언 내용 | 위치 |
| ----- | ---------------- | ----- |
| **에코시스템(Ecosystem)** | 전체 프로젝트에 존재하는 서비스 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **앱(App)** | 이 특정 앱이 필요로 하는 서비스 | `config/default.json` → `omnitron: { ... }` |

에코시스템 계층은 "포트 5432에서 이러한 데이터베이스들과 함께 Postgres를 실행한다"고 정의하고, 앱 계층은 "이러한 환경 변수들과 함께 `main` 데이터베이스에 접근해야 한다"고 선언합니다. 리졸버(resolver)가 이 둘을 서로 연결합니다.

## 인프라 소유권 {#infrastructure-ownership}

종속성 검색은 애플리케이션에 무엇이 필요한지 파악할 뿐, 모든 노드에 해당 종속성을 프로비저닝하거나 마이그레이션을 실행할 권한을 부여하지는 않습니다. 스택의 `infrastructureOwnership`이 그 책임을 선언합니다:

| 모드 | 책임 |
| --- | --- |
| `stack` (기본값) | 스택이 검색된 요구 사항과 인프라 선언을 병합하고, 서비스를 프로비저닝하며, 마이그레이션을 소유합니다 |
| `controller` | 생성된 로컬 노드 할당이 컨트롤러가 제공한 연결 설정을 사용하여 애플리케이션을 시작하며, `managedOrigin`이 원본 프로젝트/스택을 식별합니다 |
| `external` | 스택이 명시적으로 구성된 기존 서비스에 대해 애플리케이션을 시작하며, 외부 운영자가 프로비저닝과 마이그레이션을 소유합니다 |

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

컨트롤러는 원본 스택의 인프라에 대한 책임을 계속 유지합니다. 노드 할당을 재시작할 때 애플리케이션 요구 사항을 새로운 `sample/deployed` 컨테이너로 재해석하거나, 기본 데이터베이스/Redis 엔드포인트로 대체하거나, 마이그레이션을 다시 실행해서는 안 됩니다. 생성된 할당은 해석된 애플리케이션 구성과 명시적 원본 바인딩을 유지합니다. 이는 Omnitron의 프로비저닝 및 마이그레이션 단계를 관장하며, 애플리케이션이 소유한 시작 훅은 여전히 애플리케이션 자체 구성을 따르므로 동일한 소유권 정책을 준수해야 합니다.

비소유(non-owning) 모드는 컨트롤러의 원격/클러스터 스택이 아닌 로컬 애플리케이션 할당에만 적용됩니다. 비소유 모드는 스택 수준 인프라 선언과 `serviceOverrides`를 거부하고, 다른 스택에 속한 에코시스템 기본값을 무시하므로 애플리케이션 연결을 명시적으로 제공해야 합니다. 일부 종속성만 외부 서비스인 경우, 소유 스택에서도 서비스별 외부 오버라이드를 사용할 수 있습니다. 소유권 진단은 이러한 경우를 사용 불가능한 Docker 데몬과 구분합니다. 외부 준비 상태는 적절한 검사를 통해 엔드포인트 도달 가능성, 자격 증명 및 스키마가 검증될 때까지 **알 수 없음(unknown)**으로 유지되며, 프로비저닝을 건너뛴다고 해서 데이터베이스가 준비되었다는 증명이 되지는 않습니다.

소유권 새로고침은 스택이 비소유 상태가 될 때 더 이상 사용되지 않는 프로세스 내 모니터를 해제할 수 있습니다. 컨테이너를 중지 또는 제거하거나, 볼륨을 변경하거나, 마이그레이션을 실행하지는 않습니다. `managedOrigin`은 있지만 명시적 소유권 모드가 없는 레거시 할당은 마이그레이션될 때까지 fail-closed로 동작합니다. 바인딩되지 않은 이전 버전의 생성된 구성은 이름만으로 식별할 수 없으며, 감사를 거친 원본 바인딩과 호환되는 런타임이 필요합니다. 새 생성기는 실행 중인 노드를 소급하여 수정하지 않습니다.

`--keep-infrastructure` 옵션을 사용한 유지보수 중지 역시 영구적인 보존 정책을 유지합니다. 검토된 보존 시작은 프로비저닝이나 설정 및 마이그레이션 재실행 없이 기존 네이티브 리소스를 다시 확인합니다. 일반 시작과 자동 시작은 해당 정책을 우회할 수 없습니다. 유지된 릴리스를 재개할 때는 [보존 시작 검토](./cli.md#restart-with-preserved-infrastructure)를 따르고, 해당 변경이 의도된 경우에만 별도로 검토된 조정을 선택하세요.

## 준비 상태에는 필수 서비스 설정이 포함됩니다 {#readiness-includes-required-service-setup}

실행 중인 컨테이너, 성공한 네이티브 상태 프로브, 그리고 완료된 서비스 설정은 각각 별개의 사실입니다. Omnitron은 이 세 가지를 모두 유지합니다. `postProvision`이 있는 프리셋은 인프라가 준비 상태가 되기 전에 반드시 성공적으로 완료되어야 합니다. PostgreSQL 데이터베이스 생성 및 필수 확장 설치, 그리고 익명 접근이 비활성화된 MinIO 버킷 생성은 필수 설정에 해당합니다. 부분적인 성공으로는 스택이 준비 상태를 보고할 수 없으며, 진단 결과에서 실패한 선언을 식별합니다.

설정 상태와 사유를 확인하려면 `omnitron infra status --stack <project>/<stack>` 또는 `omnitron stack status <project> <stack>`을 사용하세요. Console은 Containers와 스택 인프라에서 동일한 근거를 보여줍니다. Docker 상태 열은 네이티브 프로브 결과로 유지되므로 실패한 설정 옆에 `healthy`라고 표시될 수 있습니다. `pending`은 설정이 아직 완료되지 않았음을 의미하고, `ready`는 관찰된 컨테이너 세대에 대해 설정이 완료되었음을 확인하며, `failed`에는 실패 사유가 포함됩니다. 설정 관찰 기록이 없는 경우는 **검증되지 않음(not verified)** 상태이며, 구형 데몬이나 네이티브 전용 목록만으로는 설정이 성공했음을 증명할 수 없습니다. 로컬 데몬을 사용할 수 없는 경우 범위가 지정되지 않은 `infra status`는 네이티브 전용 데이터로 레이블을 지정합니다.

`--stack`이 없으면 인벤토리는 이 머신을 대상으로 합니다. `--stack example/dev`를 지정하면 컨트롤러가 공개 프로젝트와 스택을 해석한 다음, 등록된 소유권 레이블을 기준으로 로컬 컨테이너를 선택합니다. 원격 또는 클러스터 스택의 경우 응답은 해당 노드에서 가져옵니다. 서비스가 0개라고 보고한 노드는 인벤토리를 보고하지 않은 노드와 별도로 식별됩니다. 노드별 커버리지가 불완전하면 0이 아닌 종료 코드를 반환하고 응답한 노드의 행은 유지합니다. 컨트롤러가 요청된 스택을 해석할 수 없는 경우 명령은 실패를 보고합니다.

실패한 설정은 네이티브 상태가 허용하는 한 제한된 백오프(bounded backoff)로 재시도됩니다. 이는 달리 정상인 컨테이너를 재시작하지 않습니다. 새 컨테이너 ID, 재시작 시간 또는 변경된 설정 선언은 이전 확인 결과를 무효화합니다. 백엔드 핸드오프는 관찰 기록을 보존하며, 네이티브 폴링이 실패한 설정을 지울 수 없습니다. 구형 백엔드는 롤백 후 이러한 새 설정 진단을 강제하지 않습니다.

사용자 정의 프리셋 훅은 멱등성(idempotent)을 가져야 하며 필수 단계가 실패할 경우 오류를 throw해야 합니다. PostgreSQL 확장은 선택한 이미지에 반드시 존재해야 합니다. MinIO 설정 재시도는 이전 구성으로 생성된 버킷에 대해서도 `anonymous=none`을 복원합니다. 설정 오류는 Titan 진단을 사용하며 텍스트 길이를 제한하기 전에 알려진 서비스 자격 증명을 마스킹(redact)합니다. 인프라 준비 상태 결과는 애플리케이션 스키마 마이그레이션, 외부 서비스 또는 종단 간 애플리케이션 상태를 보증하지 않으며, 이에 대해서는 별도의 검사가 수행됩니다.

네이티브 회귀 검사인 `node test/runtime/preset-readiness.mjs dist`(빌드 후 `apps/omnitron`에서 실행)를 실행하려면 캐시된 PostgreSQL 및 MinIO 프리셋 이미지가 필요합니다. 이 검사는 네트워크나 게시된 포트가 없고 제한된 CPU/메모리 및 메모리 기반 데이터를 사용하는 비공개 컨테이너만 생성하며, 완료 후 해당 컨테이너들을 정확히 제거합니다.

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

- **프리셋 축약형** — `{ preset: 'postgres', config?: {...} }`. 프리셋 레지스트리가 이를 전체 `IServiceRequirement`로 확장합니다.
- **전체 요구 사항** — 사용자 정의 서비스를 위한 직접적인 `IServiceRequirement` 객체입니다.

### 내장 프리셋 {#built-in-presets}

| 프리셋 | 유형 | 기본 포트 | 비고 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 확장, 데이터베이스, 버전 구성 가능 |
| `redis` | cache | `6379` | `maxmemory` 정책 구성 가능 |
| `minio` | storage | `9000` (API), `9001` (콘솔) | 버킷, 할당량(quota), 공개/비공개 설정 |
| `openresty` | gateway | `8080` | `configDir` 마운트, 핫 리로드 가능한 Lua |
| `tor` | daemon | 구성 가능 | 히든 서비스(Hidden service) 지원 |

프리셋은 버전이 관리되므로, omnitron 버전을 올리면 프리셋 기본값이 변경될 수 있지만 각 프로젝트는 자체 에코시스템 구성을 고정합니다.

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

| 선언 | 효과 |
| ----------- | ------ |
| `"database": true` | 공유 Postgres에 이 앱을 위한 데이터베이스를 자동 생성하고 `DATABASE_URL`을 주입합니다 |
| `"database": { "dedicated": true }` | 전용 Postgres 컨테이너를 프로비저닝합니다 |
| `"database": { "dialect": "mysql" }` | 방언(Dialect) 힌트입니다(프리셋 아키텍처는 대안을 지원하지만 현재는 `postgres`만 내장되어 있습니다) |
| `"redis": true` | Redis DB 인덱스를 자동 할당하고 `REDIS_URL`을 주입합니다 |
| `"redis": { "dedicated": true }` | 전용 Redis 컨테이너를 프로비저닝합니다 |
| `"s3": true` | 공유 MinIO의 기본 버킷을 사용합니다 |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 할당량이 지정된 명명된 버킷을 사용합니다 |

### 사용자 정의 인프라 {#custom-infrastructure}

프리셋 이상의 인프라가 필요한 앱의 경우 `infrastructure: { <name>: {...} }` 아래에 전체 `IServiceRequirement`를 선언하세요.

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
| -------- | ----------- |
| `${host}` | 프로비저너가 해석한 호스트 이름 / IP |
| `${port:<name>}` | 명명된 포트에 대해 해석된 포트 |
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

**인프라 게이트(infrastructure gate)**(`infrastructure-gate.ts`)는 모든 `critical: true` 서비스가 정상 상태가 될 때까지 앱 시작을 차단합니다. 비필수(non-critical) 서비스는 최선 노력(best-effort) 방식으로 처리됩니다.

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

`<appName>/<serviceName>` 키를 사용하여 앱 범위로 오버라이드를 지정할 수도 있습니다:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 프로바이더 {#docker-provider}

Docker는 `dev` / `test` 스택의 기본값입니다. 프로바이더는 다음 작업을 수행합니다:

1. 이미지를 가져옵니다(로컬에 없는 경우).
2. 컨테이너 네트워크가 없으면 생성합니다.
3. 선언된 포트 / 볼륨 / 환경 변수로 컨테이너를 시작합니다.
4. 상태가 정상이 될 때까지(또는 `startupTimeout`까지) Docker의 헬스 체크를 폴링합니다.
5. `ContainerState`를 리졸버에 보고합니다.

컨테이너 수명 주기는 지속적으로 조정(reconcile)됩니다. 프로바이더는 선언된 서비스가 실행 중인 컨테이너와 일치하는지 주기적으로 확인합니다. 드리프트가 발생한 컨테이너는 재시작되고, 고아 컨테이너는 제거됩니다.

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

`volumes`는 배열이 아니라 **맵**(`name → path | spec`)이며, 컨테이너 환경 변수는 `env`가 아니라 `environment`입니다. `privileged` / `capabilities` 필드는 없습니다.

### 컨테이너 리소스 제한 {#container-resource-limits}

`docker.resources`는 동일한 할당기(allocator)를 통해 서비스 컨테이너와 Docker 애플리케이션에 적용됩니다:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

메모리 크기는 Docker의 이진 단위를 사용합니다. 양수 RAM 제한 또는 예약(reservation)은 최소 6 MiB 이상이어야 하며, 예약은 0이 아닌 하드 제한(hard limit)을 초과할 수 없습니다. 예약은 하드 상한이 아닌 소프트 목표입니다. 메모리 또는 CPU가 0이면 해당 제한이 제거되며, 스왑을 구성하지는 않습니다. CPU 값은 유한하고 음수가 아니며 나노 CPU 단위로 정확히 표현 가능해야 합니다. 공유 메모리 크기가 0이면 Docker의 기본값이 선택됩니다. 최상위 `docker.shmSize`가 있는 경우 `docker.resources.shmSize`를 재정의합니다.

유효성 검사는 네트워크, 볼륨 또는 컨테이너를 생성하기 전에 실행됩니다. 생성 후 Omnitron은 CPU 할당량 재정의를 포함한 실제 Docker `HostConfig`를 확인합니다. 원하는 사양(desired-spec) 레이블만으로는 제한이 적용되었다는 증거가 되지 않습니다. 동일한 관찰 결과는 인프라 조정 및 핸드오프 채택(handoff adoption)에도 참여합니다.

**기존 배포:** 이전 버전에서는 리소스 선언을 Docker에 전달하지 않고도 유지할 수 있었습니다. 이제 조정(reconciliation) 단계에서는 상태 저장 서비스를 포함하여 이러한 컨테이너를 재생성이 필요한 상태로 보고합니다. 유지보수 기간 전에 계획, 명명된 볼륨, 이미지 고정(pin) 및 실제 제한을 점검하십시오. 백엔드 핸드오프는 일치하지 않는 인프라를 조용히 수락하는 대신 거부해야 하며, 재생성이 필요한 경우 교체용 컨테이너 ID가 예상됩니다. 기존 명명된 볼륨은 재사용되지만, 컨테이너 교체 시 서비스가 중단됩니다.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

명명된 볼륨은 필요할 때 생성되며 컨테이너가 재시작되어도 유지됩니다. 바인드 마운트는 호스트 경로에서 있는 그대로 읽습니다.

## 베어메탈 프로바이더 {#bare-metal-provider}

`prod` 스택(또는 Docker를 사용하지 않으려는 모든 환경)의 경우 베어메탈 프로비저닝 힌트를 선언하십시오. 이는 대상 호스트에서 서비스를 설치 / 위치 파악 / 검증하는 방법을 Omnitron에 알려줍니다:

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

직접 관리하지 않는 외부 호스트의 경우 `external: { host, ports }`가 포함된 스택 `serviceOverride`(아래 참조)를 사용하는 것이 좋습니다. 이를 사용하면 프로비저닝이 비활성화되고 연결만 구성됩니다.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

여기에는 서비스 디스커버리 계층(`consul` / `k8s` 프로바이더 없음)이 없으며, 베어메탈 설정은 설치 + 디스크 상의 레이아웃을 설명합니다. 활성 외부 엔드포인트는 `serviceOverrides.external`을 통해 연결됩니다.

### 호스트 패키지 추적 {#tracking-host-packages}

호스트 종속성을 사용하는 베어메탈 변형(variant) 아래에 해당 종속성을 선언하십시오. 예를 들어 시스템 Tor 프록시를 사용하는 서비스는 호스트 배포판의 안정(stable) 릴리스를 추적할 수 있습니다.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

선택적 HTTPS 리포지토리는 `<VERSION_CODENAME>/main` 바이너리 채널을 선택합니다. 범위가 지정된 `Signed-By` 키를 사용하여 노드에 구성하십시오. 리포지토리가 없으면 호스트의 APT 정책이 후보를 선택합니다. `Requires=tor@default.service`와 같은 systemd 종속성은 서비스 실행 순서만 지정하며 패키지 버전 제약 조건은 포함하지 않습니다.

`omnitron infra inspect <project>/<stack>`는 로컬 인덱스를 읽어 설치된 버전과 후보 버전, 패키지 고정(hold) 상태 및 소스 불일치를 보고합니다. 관리자는 Console의 **Stacks → Diagnose → Inspect hosts**에서 동일한 근거를 확인할 수 있습니다. 스택 프로비저닝은 버전을 확인하기 전에 인덱스를 새로 고칩니다. 미리보기에는 새로운 전이적(transitive) 종속성이 모두 나열됩니다. 프로비저닝은 선택 항목을 다시 검사하고 제거, 다운그레이드, 다른 설치된 패키지의 변경 또는 종속성 집합의 변경을 거부합니다. 패키지 관리자 스크립트가 서비스를 재시작할 수 있으므로 유지보수 기간 중에 라이브 업그레이드를 검토하십시오. 패키지 검사는 점검 및 프로비저닝 시 실행됩니다. 배포 사이에 업데이트가 필요한 경우 호스트에서 예약된 패치 유지보수를 구성하십시오.

Docker `tor` 프리셋에는 별도의 패키지 수명 주기가 있습니다. Alpine 3.24 엔트리포인트는 컨테이너에 이미 패키지가 설치되어 있는 경우를 포함하여 시작 시 안정(stable) 브랜치에서 Tor를 확인합니다. 실행 중인 프로세스는 재시작될 때까지 현재 바이너리를 유지합니다. 시스템 프록시와 어니언(onion) 게이트웨이를 독립적으로 점검하십시오.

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

`omnitron infra status` / `omnitron infra ps`가 이를 출력합니다.

상태(health)는 컨테이너가 `running` 상태일 때만 현재의 Docker 프로브 결과를 반영합니다. 중지되었거나 일시 중지되었거나 재시작 중인 컨테이너는 수명 주기 상태와 함께 `health: none`을 보고하며, 이전 실행에서 저장된 Docker의 프로브 결과는 현재 판정으로 재사용되지 않습니다. 종료 실패, OOM 강제 종료(kill) 및 그 원인은 `error`에서 계속 확인할 수 있습니다. 동일한 측정값이 CLI, Console 및 토폴로지에 전달됩니다.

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

조정자는 30초마다 실행되며, 요청 시(`omnitron infra up` / `infra down`)에도 실행됩니다.

### 변경된 선언 적용 {#applying-changed-declarations}

프로젝트의 구성을 다시 읽은 후 중지되거나 실패한 스택을 시작하면 현재 인프라 선언을 다시 해석(resolve)합니다. 로컬 관리자와 수신 노드는 동일한 프로비저닝 경로를 통해 이 계획을 적용합니다. 기존 옵저버는 재사용되며, 첫 번째 선언이 영구 캐시로 남지는 않습니다. 이미 실행 중인 스택을 시작하는 작업은 멱등성을 유지하며 구성 변경 사항을 배포하지 않습니다.

이미지, 환경 변수, 마운트, 명령어 또는 네이티브 헬스 체크가 변경되면 일반적인 사양 조정을 거칩니다. 영향을 받는 컨테이너만 재생성되며, 변경되지 않은 서비스는 네이티브 ID를 유지합니다. 명명된 볼륨은 그대로 유지됩니다. 데이터베이스 또는 버킷 설정을 변경하면 컨테이너 사양이 변경되지 않았더라도 이전 준비 상태(readiness) 결과가 무효화되며, 필수 설정이 다시 성공해야 합니다. 컨테이너 교체는 영향을 받는 서비스를 중단시킬 수 있으므로, 변경된 선언을 적용하기 전에 해당 중단을 계획하고 데이터/스키마 호환성을 확인하십시오.

이전 정의를 교체하기 전에 전체 후보가 먼저 해석됩니다. 이전의 상태 점검(health sweep), 네이티브 조정 및 엔드포인트 정리가 먼저 완료(drain)됩니다. 동시 프로비저닝, 중지, 소유권 새로 고침 또는 백엔드 핸드오프는 동일한 스택에 대한 충돌 작업을 조용히 승인할 수 없습니다. 재시도가 실패하면 진단 및 재시도를 위해 옵저버와 수락된 원하는 상태(desired state)를 유지합니다. 해석이 유효하지 않으면 이전 정의가 그대로 유지됩니다.

선언을 제거하면 옵저버가 해제되지만, 해당 컨테이너나 데이터는 삭제되지 **않습니다**. 명시적 제거를 위해서는 스택이 소유한 리소스에 대한 일반적인 검토된 중지 경로를 여전히 거쳐야 합니다. 모니터링 전용 소유권 새로 고침 역시 분리되어 있으며, 유지된 컨테이너의 사양을 변경할 수 없습니다.

빌드 후 `apps/omnitron`에서 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`을 실행하면 네이티브 재구성, 멱등적 재시도 및 유지된 볼륨 센티넬(sentinel)을 사용한 검토된 중지/시작을 테스트할 수 있습니다. 이 픽스처는 캐시된 `alpine:3.24`에서 격리된 두 개의 컨테이너를 사용하고, 포트를 게시하지 않으며, 검증 후 자체 컨테이너와 임시 볼륨만 제거합니다.

### 중지한 컨테이너가 다시 실행되는 경우 {#a-container-you-stopped-comes-back}

이는 운영자가 가장 먼저 마주치는 분기이며 다른 현상으로 오해하기 쉽습니다. **실행 중이 아닌 선언된 서비스는 한 틱(tick) 이내에 다시 시작됩니다** — 중지한 지 최대 30초 후에 `docker stop`이 취소된 것처럼 보입니다. 데몬은 `Service not running — auto-restarting`을 기록합니다.

인프라에서 장애를 재현해 보기 전에 미리 알아두는 것이 좋습니다: `docker stop sample-dev-redis`는 서비스를 계속 중지 상태로 유지하는 것이 아니라 다음 조정 틱까지만 지속됩니다. 컨테이너 자체의 `RestartCount`는 `0`으로 유지되지만(Docker가 재시작한 것이 아니기 때문) `StartedAt`은 변경되며, 이를 통해 Docker 재시작 정책과 구별할 수 있습니다. 서비스를 중지 상태로 유지하려면 `omnitron infra down`(조정자가 수정하는 드리프트가 아니라 선언된 의도임)을 통해 중지하거나 데몬이 관리하지 않는 일회성 컨테이너를 실행하십시오.

### 재시도를 중단하는 시점 {#when-it-stops-trying}

재시작이 실패하면 30초부터 시작해 최대 15분까지 두 배씩 증가하는 지수 백오프(exponential backoff)에 진입합니다. 실행 중인 **비정상(unhealthy)** 컨테이너의 복구에도 동일한 지연 시간이 사용되며, 생성에는 성공했지만 새 컨테이너가 정상 상태가 되지 않은 경우를 포함하여 모든 재생성 시도를 횟수에 포함합니다. `starting`, 알 수 없는 상태 및 성공적인 생성 호출만으로는 복구가 완료된 것으로 간주하지 않습니다. 실패한 필수 설정 없이 `healthy`로 관찰된(또는 네이티브 프로브를 선언하지 않은) 실행 중인 컨테이너는 지연 시간을 초기화합니다. 백오프 상태는 데몬의 진단 로그에서 계속 확인할 수 있습니다.

비정상 상태 복구에는 다음 조건이 모두 필요합니다:

- 동일한 전체 컨테이너 ID 및 `StartedAt`에 대해 서로 다른 완료된 실패 Docker 프로브 결과. 캐시된 결과 하나를 다시 읽는 것은 또 다른 실패로 계산되지 않습니다.
- 해당 비정상 인스턴스(incarnation)의 첫 번째 유효한 관찰 이후 최소 60초가 경과했으며, 그 기한 이후에 새로운 실패가 발생해야 합니다.
- 마지막 프로브가 60초를 넘지 않았고, 미래 날짜이거나 현재 컨테이너 시작 시간 이전 날짜가 아니어야 합니다. 네이티브 근거가 누락되었거나 유효하지 않으면 컨테이너를 그대로 두고 복구가 대기 중인 이유를 기록합니다.
- 만료된 재시도 지연 시간 및 제거 직전의 새로운 네이티브 점검. 복구, 재시작 또는 교체된 컨테이너는 해당 결정을 취소합니다.

Docker 자체의 `restarting` 상태는 네이티브 재시작 정책에 맡깁니다. 자동 상태 복구와 일반 프로비저닝은 동일한 컨테이너별 변이 잠금(mutation lock)을 사용하며, 모니터링 소유권이 핸드오프되기 전에 둘 다 완료(drain)됩니다. 일치하는 Omnitron 할당 레이블을 가진 정확한 네이티브 ID만 제거할 수 있습니다. 프로브 명령어 출력은 `healthCheck`에서 제외됩니다. 메타데이터에는 완료 시간과 종료 코드만 포함되므로 이 진단 필드를 통해 명령어 출력이 유출될 수 없습니다.

백엔드 핸드오프는 네이티브 실패 근거와 재시도 지연 시간을 유지합니다. 이전 스냅샷을 가져오면 새로운 확인 기간이 시작됩니다. 과거의 폴링 횟수만으로는 서로 다른 실패를 증명할 수 없기 때문입니다. 이전 백엔드로 롤백하면 해당 버전의 복구 정책이 복원되며, 최신 버전의 안전 보장은 유지되지 않습니다.

Docker의 실제 프로브 타임스탬프와 경과 유예 시간을 확인하려면 빌드 후 `apps/omnitron`에서 `node test/runtime/native-health-recovery.mjs dist`를 실행하십시오. 이 테스트는 0.25 CPU, 32 MiB 메모리, 네트워크·포트·볼륨 없이 캐시된 `alpine:3.24` 이미지를 사용하는 일회성 컨테이너 하나를 사용합니다. 최소 60초 동안 실제 실패와 복구를 관찰한 다음 자체 컨테이너만 제거합니다.

## 유령 엔드포인트 정리기 {#phantom-endpoint-janitor}

충돌하거나 제거된 앱은 상태 저장소에 오래된(stale) 환경 변수 주입 항목을 남깁니다. 유령 엔드포인트 정리기(phantom janitor)는 이를 정리합니다:

- 제거된 앱에서만 참조하는 엔드포인트 → 유령(phantom)으로 표시됩니다.
- 보존 기간이 지난 유령 엔드포인트는 상태 저장소에서 삭제됩니다.
- 기본 Docker 컨테이너는 명시적으로 요청하지 않는 한 제거되지 않습니다(운영자가 데이터를 보존하고 싶을 수 있기 때문입니다).

## 인프라의 시크릿 {#secrets-in-infrastructure}

서비스별로 `secrets`를 통해 선언됩니다:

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

`:` 앞의 문자열은 템플릿에서 사용되는 논리적 이름이며, `{ secret: 'X' }`는 데몬의 암호화된 시크릿 저장소(`omnitron secret set X ...`)에 있는 키를 참조합니다. 시크릿은 **주입 시점에** 해석되며, 디스크에는 절대 기록되지 않습니다.

## 서비스별 헬스 체크 {#health-checks-per-service}

헬스 체크는 중첩된 프로브 블록 집합이 아니라 단일 구별된(discriminated) `{ type, target }` 쌍입니다:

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

`http`, `tcp`, `command`, `jsonrpc`(마지막 항목은 블록체인 데몬용)의 네 가지 프로브 유형이 있습니다. 인프라 게이트는 이를 사용하여 종속 앱의 시작 게이트를 언제 해제할지 결정합니다.

## API 게이트웨이 통합 {#api-gateway-integration}

`gateway`가 설정되면(프리셋 또는 커스텀) Omnitron은 `configDir`과 자동 생성된 업스트림 맵을 결합해 OpenResty 설정을 생성합니다. 이 작업은 `gateway-generator.ts`가 수행합니다.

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

즉, 앱 프로세스의 포트가 변경되더라도 운영자가 작성한 nginx 설정은 바뀌지 않으며, 생성된 업스트림 맵이 항상 현재 위치를 가리킵니다.

## CLI 인터페이스 {#cli-surface}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron infra up` | 모든 인프라를 프로비저닝합니다. |
| `omnitron infra down` | 관측된 Docker ID를 기준으로 소유한 독립 실행형 컨테이너를 중지하고 제거합니다. 볼륨은 유지되며, 레거시 `--volumes` 플래그를 사용하면 오류가 반환됩니다. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 로컬 호스트 인벤토리 또는 선택한 스택의 관측된 컨테이너 및 구성을 확인합니다. |
| `omnitron infra logs [service] [-f] [-n N]` | 컨테이너 로그를 실시간으로 확인합니다. |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 로컬 스택의 PostgreSQL 셸을 열거나 SQL을 한 번 실행합니다. 명령어는 클라이언트의 종료 상태를 반환합니다. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 로컬 스택의 Redis 셸을 열거나 선택한 데이터베이스에서 Redis 명령을 실행합니다. |
| `omnitron infra migrate [app] [--dry-run]` | 워크스페이스 패키지 마이그레이션 스크립트를 의존성 순서대로 해석해 실행합니다. 패키지를 점검하려면 `--dry-run`을 사용하세요. |
| `omnitron infra reset --yes` | 소유한 독립 실행형 컨테이너를 재생성하고 기존 볼륨을 재사용합니다. |

한 호스트에 동일한 서비스를 가진 스택이 여러 개 있는 경우, 소유 스택을 명시적으로 선택하세요. CLI는 프로젝트 및 스택 레이블을 매칭하고 ID로 검사된 컨테이너를 엽니다. 범위가 지정된 애플리케이션 데이터베이스가 없으면 명령이 오류와 함께 종료됩니다. 원격 스택의 경우 해당 노드에서 터미널을 열어 명령을 실행하세요.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 전체 레퍼런스: [CLI / 인프라](./cli.md#infrastructure).

## 장애 유형 {#failure-modes}

| 증상 | 원인 | 해결 방법 |
| ------- | ----- | --- |
| 앱이 "waiting for infrastructure" 상태에서 멈춤 | 필수 서비스가 비정상 상태이거나 타임아웃 발생 | `omnitron infra status`로 확인하고 `startupTimeout` 값을 늘립니다. |
| `omnitron infra up`에서 포트 충돌 보고 | 두 스택이 동일한 포트를 두고 경합함 | 스택 설정에서 `portOffsets`를 사용합니다. |
| Reconciler가 컨테이너를 계속 재생성함 | 이미지가 변경되었으나 캐시가 오래됨 | `docker pull` 또는 `omnitron infra reset`을 실행합니다. |
| 앱에 유령(phantom) 환경 변수가 남아 있음 | 이전 서비스 선언이 정리되지 않음 | Phantom janitor가 자동으로 처리하므로 보존 기간(retention window) 이후에 다시 실행합니다. |
| 헬스 체크는 통과하지만 앱이 연결할 수 없음 | 네트워크 방화벽 또는 Docker 네트워크 불일치 | 컨테이너가 올바른 네트워크에 있는지 확인하고 `omnitron infra logs <service>`를 점검합니다. |

## 안티패턴 {#anti-patterns}

- **앱 코드에 `DATABASE_URL`을 하드코딩하는 행위.** 이 하위 시스템의 핵심 목적은 해당 값을 주입하는 것입니다. `process.env.DATABASE_URL`을 읽어 사용하세요.
- **필수 서비스에서 `critical: true`를 생략하는 행위.** 이 설정이 없으면 데이터베이스가 준비되기 전에 앱이 시작되어 심각한 오류로 중단됩니다. 기본값이 `true`이므로 그대로 두세요.
- **DB 오프셋 없이 dev와 staging 간에 `redis` 인스턴스를 공유하는 행위.** 키스페이스가 충돌합니다. `portOffsets`와 `redisDbOffset`을 사용하세요.
- **데이터베이스를 비우기 위해 컨테이너 리셋을 사용하는 행위.** 리셋은 명명된 볼륨(named volume)을 유지합니다. 데이터베이스 내용을 변경하려면 검토된 데이터베이스 자체 유지보수 절차를 사용하세요.
- **환경 변수 템플릿에 시크릿을 리터럴로 직접 포함하는 행위.** `${secret:X}` 템플릿을 사용하면 데몬이 주입 시점에 복호화합니다.
- **리졸버를 우회해 Docker compose를 수동으로 작성하는 행위.** `omnitron.config.ts`와의 불일치로 인해 reconciler가 반복적으로 재조정을 시도하는 스래싱(thrashing)이 발생합니다.

## 프로비저닝 전 준비 상태 점검 {#readiness-before-provisioning}

환경을 시작하기 전에 `omnitron stack diagnose <project> <stack>` 또는 **Stacks → Diagnose**를 사용하세요. 이는 애플리케이션 훅의 드라이런(dry-run) 실행이 아닌 상태 관찰 작업입니다. 포트를 예약하거나 새 소유자를 등록하지 않고, 프로비저닝과 동일한 리졸버를 사용하여 로컬 인프라 계획을 해석합니다.

자동으로 추론된 데이터베이스 및 버킷 요구 사항은 명시적인 포트 또는 자격 증명 재정의가 있어도 유지됩니다. 동일한 컨테이너에 대해 선언이 충돌하는 경우 첫 번째 애플리케이션의 사양을 임의로 선택하지 않고 계획을 거부합니다. 유효하지 않은 서비스 프리셋은 다른 레거시 계획으로 폴백하지 않고 해석 단계에서 실패합니다. 지원 범위는 [Console 준비 상태 리포트](./console.md#stacks)를, 자동화 관련 내용은 [CLI 종료 코드](./cli.md#stack-management)를 참고하세요.

## 참고 항목 {#see-also}

- [설정](./configuration.md) — `infrastructure: { ... }`가 위치하는 곳
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronInfra` 메서드
- [아키텍처](./architecture.md#infrastructure-subsystem) — 이 기능이 속하는 전체 구조
