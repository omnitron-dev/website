---
sidebar_position: 7
id: "ko/omnitron/configuration"
slug: "/ko/docs/omnitron/configuration"
title: "설정"
description: "omnitron.config.ts, defineEcosystem(), defineSystem()의 모든 필드를 설명합니다."
locale: "ko"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# 설정 {#configuration}

하나의 리포지토리는 [여러 스택을 가진 하나의 프로젝트](./projects.md)입니다.
공유 애플리케이션 정의에는 루트 설정을 사용하십시오. 추가 설정은 별도의 프로젝트를
생성하지 않고도 명명된 스택을 추가할 수 있습니다.

Omnitron은 두 개의 파일로 동작합니다:

| 파일 | 목적 | 임포트 |
| ---- | ---- | ------ |
| `omnitron.config.ts` (리포지토리 루트) | **에코시스템(Ecosystem)** — 존재하는 앱, 스택, 인프라 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (앱별) | **시스템(System)** — 앱이 실행하는 프로세스 | `defineSystem({ ... })` |

에코시스템은 데이터 또는 팩토리를 `default`로 내보내며, 부트스트랩은 시스템
정의를 내보냅니다. 에코시스템 로더는 선택한 프로젝트 디렉터리에서 `omnitron.config.ts`,
`.js`, `.mjs` 순서로 파일을 확인합니다. `loadEcosystemConfigFile`을 사용하면
명시적인 파일을 선택할 수 있습니다. 데몬은 시작 시 각 앱의 부트스트랩을 읽습니다.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts,
defaults.ts) 기준으로 검증되었습니다.

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

슈퍼바이저, 모니터링 및 로깅 설정 섹션이 생략되면 기본값이 사용됩니다.

### 팩토리와 새로운 설정 읽기 {#factories-and-fresh-configuration-reads}

비동기 팩토리를 사용하면 빌드 입력과 런타임 시크릿을 분리할 수 있습니다:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime`이 기본 단계입니다. 일반 릴리스 빌더는 `release`를 전달하므로 예제의
토큰을 읽을 필요가 없습니다. 예제의 선택된 애플리케이션은 여전히 bootstrap,
script 또는 정확한 릴리스 참조를 선언해야 합니다. 빌드 입력과 임포트된 등록
정보는 [소스 승인(source admission)](./releases.md)에 참여합니다.

모든 읽기 작업은 실제 파일과 전체 네이티브 임포트 그래프를 수명이 짧은 새
프로세스에서 평가합니다. 전이적(transitive) 임포트를 변경하면 다음 리로드 시
즉시 반영되며, 이전 선택에서 남은 ESM 또는 CommonJS 캐시는 유지되지 않습니다.
TypeScript, `import.meta.url`, `createRequire`, 호출 작업 디렉터리 및 현재
환경은 일반적인 의미를 그대로 유지합니다. 상대 앱 경로는 이후 설정 디렉터리를
기준으로 고정되며, 명시적인 절대 `cwd`는 그대로 유지됩니다.

팩토리는 일반 선언적 객체, 배열 및 유한한 원시 값을 반환합니다. 선택적
`undefined` 값은 보존됩니다. 결과 내부의 함수, 접근자(accessor), 클래스
인스턴스, 순환 참조, 심볼 및 bigint 값은 조용히 제거되거나 강제 변환되지 않고
거부됩니다. 실행 가능한 수명 주기 훅은 에코시스템 결과가 아니라 `defineSystem`에
작성해야 합니다. 팩토리는 읽기가 완료된 후 프로세스가 종료되므로 서비스를 시작하거나
컨트롤러의 `process.env` 변경에 의존해서는 안 됩니다. 설정은 여전히 파일 시스템과
네트워크 접근 권한을 가진 신뢰할 수 있는 실행 코드이며, 이 격리는 권한이 아니라
최신성(freshness)과 수명을 제어합니다.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs`의 기본값은 60초이며 최대 10분까지의 양수 값을
허용합니다. 정의 읽기와 에코시스템 읽기는 동일한 자식 프로세스 수명 주기를 사용합니다.
호출자는 결과와 프로세스 종료를 대기하며, 제한 시간이 초과되면 리더 프로세스를
종료하고, 부모 연결이 끊어지면 대기 중인 비동기 읽기가 중단됩니다. 출력은 비공개로
유지되며 1 MiB로 제한되고, 반환되는 데이터는 16 MiB로 제한됩니다. 실패 시에는
자격 증명이 마스킹된(redacted) 제한된 길이의 사유(reason)와 원인(cause)이
보존됩니다. 임포트 출력은 CLI JSON을 오염시키지 않습니다.

### 최상위 필드 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 필드           | 타입                                                       | 필수     | 기본값                               |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | 포트 `8080`, 이미지 `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo (`defineEcosystem`에서는 선택 사항이며, 해석된 `IEcosystemConfig`에 채워짐) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15초 / 5초 (`defineEcosystem`에서는 선택 사항이며, 해석된 `IEcosystemConfig`에 채워짐) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14일 (`defineEcosystem`에서는 선택 사항이며, 해석된 `IEcosystemConfig`에 채워짐) |

`StackName`은 `'dev' | 'test' | 'staging' | 'prod' | string`입니다.

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]`의 각 항목은 다음과 같습니다:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| 필드            | 설명                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 고유한 앱 ID — 모든 CLI 명령어에서 사용됩니다                             |
| `bootstrap`     | 소스 또는 컴파일된 부트스트랩 경로 (`cwd` 기준 상대 경로 또는 절대 경로) |
| `script`        | 클래식 `main.ts` 경로 (레거시 단일 프로세스 앱)                           |
| `enabled`       | `false`인 경우 `startAll` 실행 시 건너뜁니다                              |
| `critical`      | `maxRestarts`를 초과하여 비정상 종료되면 **데몬**이 종료됩니다            |
| `dependsOn`     | 이 앱을 시작하기 전에 지정된 앱들이 정상(healthy) 상태를 보고할 때까지 대기합니다 |
| `env`           | 프로세스 환경 변수 위에 병합되는 앱 수준 환경 변수                        |
| `cwd`           | 상대 경로의 기준 디렉터리; 설정 파일이 위치한 디렉터리로 자동 설정됩니다  |
| `restartPolicy` | 에코시스템 `supervision`에 대한 앱별 재정의 (`afterExhaustion: 'manual' \| 'retry'` 포함) |
| `releaseFrom`   | 검증된 프로듀서 릴리스 아티팩트를 가져오는 `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 릴리스 기반 앱을 위한 컴파일된 진입점, 요청 전용 검증 진입점 및 설치된 경계 루트 |
| `startupTimeout`| 준비(ready) 핸드셰이크가 실패로 처리되기 전까지의 최대 대기 시간(ms) (기본값: 부트스트랩 자식 프로세스 `60_000` ms, 클래식 `script` 앱 `30_000` ms) |
| `watch`         | 개발 모드 파일 감시: 문자열 = 디렉터리 경로, 전체 설정 객체 또는 `false` |
| `staticCheckoutFiles` | 체크아웃 전용 `omnitron sdk reattest` 대상이 되는 클래식 `watch: false` 앱의 `cwd` 기준 정확한 추적 정적 브라우저 에셋 (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |

에코시스템 항목은 하나의 애플리케이션을 설명합니다. 복제본(replica) 수는
개별 `defineSystem` 프로세스 항목의 `processes[].instances`로 선언하며,
클래식 `script` 항목은 하나의 프로세스를 시작합니다. 애플리케이션 전체에 적용되는
`instances` 재정의는 없습니다. 기존 설정에서 1이 아닌 배수(multiplier)가
지정된 경우 요청된 것보다 적은 수의 프로세스를 조용히 시작하는 대신 수명 주기
변경 전에 거부됩니다. 런타임 풀 크기 조정은 `omnitron scale <app> <count> --process <pool>`을
사용하며 선언된 토폴로지를 다시 쓰지 않습니다.

### `AppReadinessConfig` {#appreadinessconfig}

`probes`에는 고유한 이름을 가진 1~16개의 검사가 포함됩니다. `intervalMs`(1~300초,
기본값 5초)는 결과 재사용 주기를 제한하며, `timeoutMs`(100 ms~10초, 기본값 3초)는
각 HTTP 검사의 제한 시간을 지정합니다. HTTP 프로브는 `url`, 선택적 성공 상태 코드인
`expectedStatus`, 그리고 1~16개의 정확한 JSON 스칼라 필드를 포함하는 선택적
`expect`를 선언합니다. 클래식 애플리케이션당 하나의 하트비트 프로브는 `cwd` 기준
상대 경로 `file`과 `maxAgeMs`(1초~24시간)를 선언합니다. 해당 리포트에 여러 도메인
검사를 결합하여 작성하십시오. 부트스트랩 애플리케이션은 `hooks.onHealthCheck`를
통해 완료된 작업을 보고합니다. [준비 상태 및 하트비트 예제](./diagnostics.md#classic-services-and-completed-work)를
참고하십시오.

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

파일시스템 감시자(watcher)는 전체 경로 세그먼트를 비교합니다. `['test']`는 test 디렉터리를 제외하지만, `['test/**']`는 glob 패턴이 아니므로 어떤 세그먼트와도 일치하지 않습니다. 기본값에는 `node_modules`, `dist`, `.git` 및 테스트 디렉터리가 포함됩니다. 부트스트랩 소스 변경 사항은 워크스페이스 라이브러리를 포함하여 컴파일러의 import 그래프를 사용합니다. 두 가지 감시자 모드에 대해서는 [개발 레시피](./recipes.md)를 참고하세요.

감시(watch)는 공유 소유자(owner) 내의 애플리케이션 정책입니다. 다른 애플리케이션이 개발 모드를 사용하더라도, 설치된 릴리스는 감시자와 소스 컴파일 모두에서 제외됩니다. 설치된 릴리스의 `releaseRoot`는 설치된 실행 경계를 표시하며, 실행 영수증(launch receipt)과 무결성 검사가 여전히 해당 파일들을 인증합니다. 릴리스 승인(admission)을 우회하기 위해 소스 항목에 `releaseRoot`를 추가하지 마세요.

`watch: false`는 소스 항목에 대한 자동 빌드 및 재시작을 억제하지만, 명시적으로 재시작할 때는 현재 TypeScript 소스를 여전히 컴파일합니다. 감시를 비활성화하면 감시자 해제를 기다리고 대기열에 있는 자동 재시작을 취소합니다. 감시를 활성화하면 비활성화되어 있던 동안 발생한 변경 사항을 추가 편집 없이도 조정(reconcile)합니다.

재시작이 이미 애플리케이션을 중지하는 동안 애플리케이션이 명시적으로 재정의되면, 동일한 재정의를 포함하여 이전의 재시작 요청이 취소됩니다. 애플리케이션은 현재 정의된 상태로 중지된 채 유지되므로, 상태를 점검하고 명시적으로 시작해야 합니다. 애플리케이션의 정의가 변경되지 않았을 때 전역 감시만 비활성화하면 이미 승인된 재시작이 완료될 수 있습니다.

설치된 스택을 중지하고 재개해도 이 감시 정책과 무관하게 검증된 릴리스가 유지됩니다. 이러한 보장을 위해서는 업데이트된 실행 소유자(execution owner)가 필요하며, 컨트롤러만 업데이트해서는 이전 소유자에 이미 로드된 감시자를 변경할 수 없습니다.

### `IStackConfig` {#istackconfig}

스택은 프로젝트 내의 환경을 범위로 지정합니다. 부팅 및 자동 복구는 활성화된 스택을 독립적으로 승인(admit)합니다. 즉, 로컬 Docker 가용성이 원격 연결이나 외부 인프라를 사용하는 스택을 차단하지 않습니다. 프로비저닝 실패는 영향을 받은 스택에만 귀속되며, 해당 스택은 1분에서 15분까지의 자체 지수 백오프(exponential backoff)로 재시도합니다. 실행 중이거나 성능이 저하된(degraded) 스택은 애플리케이션 감독(supervision) 하에 유지되며, 복구 과정이 해당 스택 전체를 한꺼번에 재시작하지는 않습니다.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| 필드 | 효과 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — 단일 호스트; `remote` — 단일 원격 호스트; `cluster` — 멀티 노드 |
| `infrastructureOwnership` | `stack`(기본값)은 프로비저닝 및 마이그레이션을 소유합니다. `controller`는 생성된 비소유(non-owning) 노드 할당입니다. `external`은 명시적으로 구성된 기존 서비스를 사용합니다. |
| `managedOrigin` | `controller` 할당에 필수인 소스 프로젝트/스택 바인딩이며, 프로젝트의 베이스 이름(basename)에서 추론되지 않습니다. |
| `watch` | 관리되는 소스 앱의 경우 기본값은 `true`이며, 필요 시 명시적으로 비활성화합니다. |
| `nodes` | `remote`/`cluster`용: `IStackNode` 참여 노드 목록 |
| `infrastructure` | 에코시스템 `infrastructure`의 스택별 재정의 |
| `settings` | 컨테이너 접두사, 포트 오프셋, 환경 변수, 로그 수준 |
| `apps` | `'all'` 또는 명시적 목록 — 이 스택에서 실행할 에코시스템 앱 |
| `portRange` | 이 범위 내에서 스택 서비스용 포트를 자동 할당합니다. |
| `serviceOverrides` | 선언된 인프라의 서비스별 재정의(외부 호스트 지정 등) |
| `capacity` | `omnitron topology capacity`와 롤링 배포 일시 중지 승인(admission)에서 사용하는 옵트인 `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, 선택 사항인 `monthlyCostPerHost`) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | 수신 측 로컬의 검증된 릴리스 설치 포인터(핸드오프 RPC를 통해 전달되지 않음) |

비소유(non-owning) 모드는 로컬 애플리케이션 할당에만 적용됩니다. 이러한 모드는 명시적 애플리케이션 연결 설정을 유지하고, 스택 수준의 인프라 선언과 `serviceOverrides`를 거부하며, 다른 스택에 속할 수 있는 에코시스템 인프라 기본값을 무시합니다. 요구 사항 탐색(discovery)은 노드에 대체 서비스를 생성하거나 해당 마이그레이션을 실행할 권한을 부여하지 않습니다. 자세한 내용은 [인프라 소유권](./infrastructure.md#infrastructure-ownership)을 참고하세요.

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

각 원격 노드는 자체 omnitron 데몬(일반적으로 **slave** 역할)을 실행합니다. 마스터 데몬은 `OmnitronSync` 서비스를 통해 상태 복제를 조율합니다.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

포트 오프셋을 사용하면 동일한 호스트에서 `dev` 스택과 `staging` 스택을 나란히 실행할 수 있습니다:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — 재시작 정책 {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| 전략 | 동작 |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one` | 비정상 종료된 앱만 재시작하며, 다른 앱은 계속 실행됩니다. |
| `one_for_all` | 하나의 앱이 비정상 종료되면 모든 앱을 재시작합니다(원자적 스택 재시작). |
| `rest_for_one` | 비정상 종료된 앱과 그 이후에 시작된 모든 앱을 재시작합니다(연쇄 복구). |

기본값: `one_for_one` / 재시작 `5`회 / `60 000` ms 윈도우 / 지수 백오프 `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 필드 | 효과 |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval` | 프로브 실행 주기(기본값 15초) |
| `healthCheck.timeout` | 프로브당 제한 시간(기본값 5초) |
| `metrics.interval` | 샘플링 주기(기본값 5초) |
| `metrics.historyMaxAge` | 영구 히스토리 보관 기간(기본값 `7d`); Titan이 기간을 검증합니다. 가상 `storageRoots`가 있는 관리 마스터에서는 `ControllerMetricsStorage`가 호스트 예비 공간을 보호하고 아카이브 주기를 조정합니다([관측 가능성](./observability.md#virtual-host-reserve-protection)). |
| `metrics.retention` | 레거시 숫자 설정이며, 영구 저장소를 제어하지 않습니다. |
| `alertSink` | 데몬 알림을 위한 선택적 Netron 전달 대상 `{ app, service, method, host? }` |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize`와 `maxFiles`는 디스크에서 순환되는 **파일**의 크기를 제한합니다. `databaseRetentionDays`는 **테이블**의 보관 기간을 제한합니다. 이는 서로 다른 장애 모드를 가진 별개의 저장소이며, 이 설정이 생기기 전까지 테이블에는 아무런 제한이 없어서 개발 호스트의 `logs`가 13 GB에 달하기도 했습니다. 2주라는 기간은 주말에 발생한 장애를 조사하기에 충분히 길면서도, 테이블이 디스크에서 가장 큰 공간을 차지하지 않도록 할 만큼 충분히 짧습니다.

보관 정책(retention)은 행(row)을 삭제할 뿐 파일 크기를 줄이지는 않습니다. Postgres는 해제된 페이지를 테이블 내부에 유지한 채 재사용하므로, 한 번 커졌던 테이블은 디스크에서 여전히 큰 상태로 남습니다. `doctor`는 이를 별도로 `db.bloated`로 보고하며 `VACUUM FULL` 또는 `pg_repack`으로 공간을 회수하도록 안내합니다. `logs` 테이블의 크기가 실제 행 수에 비해 훨씬 크다면 보관 정책이 정상적으로 작동하고 있으며 단지 공간만 운영체제로 반환되지 않고 있다는 뜻입니다.

데몬은 수신한 설정에 해당 키가 없으면 보관 정책을 **비활성화(off)**합니다. 수집기 내부에서 잘못된 기본값을 선택하면 아무도 요청하지 않은 히스토리를 삭제해 버릴 수 있기 때문입니다. 일반적인 방식으로 로드된 설정에는 위의 기본값이 포함되지만, 수동으로 조립한 설정에는 포함되지 않습니다.

앱별 재정의는 `IAppDefinition.observability.logging`에 위치합니다(아래의 `defineSystem` 참고).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

구성된 경우 Omnitron은 스택당 하나의 OpenResty/Lua 게이트웨이 컨테이너를 프로비저닝하며, 이는 리버스 프록시, 유지보수 모드(Redis 기반 구동), 속도 제한(rate limiting), 그리고 향후 지원될 PoW 캡차(captcha) 기능을 제공합니다.

## `defineSystem(definition)` — 앱별 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### 최상위 필드 — `IAppDefinition` {#top-level-fields--iappdefinition}

| 필드             | 타입                                                                                                                                | 필수     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — 1개 이상 포함해야 함                                                                                            |    ✓     |
| `requires`       | `IAppRequirements` *(지원 중단됨; `config/default.json`의 `omnitronConfig.infrastructure`를 사용하세요)*                              |          |
| `auth`           | 앱 수준 인증 관리자 / JWT 설정                                                                                                      |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — 선언형 인프라(database, redis, s3, 커스텀 서비스)                                                             |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem`의 핵심 {#iprocessentry--the-heart-of-definesystem}

각 항목은 정확히 하나의 포크(또는 `instances > 1`일 때는 N개의 포크로 구성된 풀)가 됩니다.

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### 토폴로지 — 프로세스 간 서비스 메시 {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron이 이 프로세스에서 `@Service` 메타데이터를 자동 탐색하고 애플리케이션의 프라이빗 Netron 컨텍스트에 프록시를 등록합니다. 풀은 로드 밸런싱 디스패치를 사용하고, 싱글톤은 현재 자식 프로세스를 따릅니다.
- `access: [...]` — 이 프로세스에 필요한 Netron 서비스 이름 목록입니다. Bootstrap은 `createToken('topology:{ServiceName}')` 아래에 DI로 프록시를 주입합니다.

서비스 이름은 단일 애플리케이션 실행 범위 내에서 해석됩니다. 다른 프로젝트나 스택의 동일한 이름은 서로 독립적이며, 하나의 애플리케이션 내부에 중복 제공자가 있으면 시작에 실패합니다. [애플리케이션 서비스 격리](./topology.md#application-service-isolation)를 참고하세요.

`access`는 주입되는 형제(sibling) 프록시를 선언합니다. 하나의 애플리케이션 내 프로세스들은 해당 앱의 프라이빗 서비스 네임스페이스를 공유하며, 이로 인해 형제 프로세스 간에 OS 격리나 메서드별 권한 부여가 생성되지는 않습니다.

#### 트랜스포트 {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

이 특정 프로세스에서 해당 프로토콜로 Netron을 노출하려면 `transports.http.port` 또는 `.websocket.port`를 설정하세요.

#### 스케일링(풀 모드, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

`auto` 전략은 `titan-pm` 오토스케일러를 사용합니다. 오케스트레이터는 목표치(생략 시 기본값 `maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`, `queueThreshold: 10`, `cooldownPeriod: 30_000`)에 따라 워커를 추가하거나 제거합니다. `fixed`는 부하와 무관하게 선언된 `instances` 수를 유지합니다.

#### 프로세스별 인증 {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false`는 명시적으로 비활성화하며, 생략하면 앱의 인증 설정을 상속합니다.

### `OmnitronAppConfig` — 선언형 인프라(앱별 `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts`가 아니라 `config/default.json`의 `omnitron` 키 아래에 위치합니다.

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

| 필드              | 타입                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated`는 읽히지 않으며, 모든 앱은 스택의 공유 PostgreSQL 컨테이너 내에 자체 데이터베이스를 할당받습니다) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated`는 읽히지 않으며, 모든 앱은 할당된 DB 인덱스를 통해 스택의 Redis 컨테이너를 공유합니다) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — 커스텀 컨테이너     |

`services`는 데몬이 프로비저닝하는 인프라가 아니라 데몬이 대신 연결해 주는 공유 기능을 활성화합니다.

| 플래그 | 연결 대상 |
| ---- | ------------- |
| `discovery` | 앱을 서비스 디스커버리에 등록합니다 |
| `notifications` | 앱을 알림(notifications) Redis 데이터베이스에 연결합니다 |
| `pricing` | `pricingRedis`(호스트, 포트, 비밀번호 및 **pricing 앱 자체의 Redis 데이터베이스 인덱스**)를 주입하여, 이 앱이 RPC로 요청하는 대신 원본에서 직접 가격 데이터를 읽을 수 있게 합니다 |

`pricing`은 알아둘 가치가 있는 옵션입니다. 설계상 앱 간(cross-app) 공유를 전제로 하며, 데이터베이스 인덱스는 사용자가 직접 작성하지 않고 데몬이 할당합니다. 또한 앱에 다른 앱의 Redis로 연결되는 통로를 제공하는 유일한 수단입니다.

Omnitron은 이러한 설정을 읽어 누락된 인프라를 프로비저닝하고, 시작 시 해석된 환경 변수(`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`)를 앱에 주입합니다. 앱은 인프라 주소를 절대 하드코딩하지 않습니다.

→ 전체 레퍼런스: [인프라](./infrastructure.md).

### 수명 주기 훅 {#lifecycle-hooks}

앱 수준 및 프로세스 수준 `hooks`는 동일한 구조를 가집니다.

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

프로세스 수준 훅은 앱 수준 훅을 재정의합니다. 클래스 모듈 엔트리(이름 있는 export 포함)의 경우, `afterCreate(app, RootModule)`은 `Application.create`에 전달된 정확히 동일한 로드된 `ModuleConstructor`를 받으므로 워커 로컬 바인딩과 [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)가 이중 번들 불일치 없이 클래스 정체성을 공유합니다(팩토리나 네임스페이스 폴백에서는 전달되지 않으며, 기존의 단일 인자 `afterCreate(app)` 훅도 계속 호환됩니다). 스키마 무결성 검사에는 `beforeStart`를 사용하고, 검증된 워커 및 프로브 준비 상태를 기준으로 활성화를 제어하려면 (`afterStart` 대신 단일 인스턴스 프로세스에서 `activation: 'after-ready'`와 함께) `prepare`를 사용하세요(프로세스 중 하나라도 `activation`을 선언하면 기본 `shutdown.timeout`은 `15_000` ms / `PREPARED_SHUTDOWN_MS`가 됩니다). 캐시 워밍업에는 `afterStart`를, 헬스 프로브에 커스텀 검사를 노출하려면 `onHealthCheck`를 사용하세요. 실행 가능한 `message` 값과 함께 이름이 지정된 `checks`를 반환하세요. `details` 같은 임의의 필드는 프로세스 헬스 계약에 포함되지 않습니다. 데몬은 CLI와 Console 모두를 위해 검사 이름과 메시지를 보존합니다. [도메인 준비 상태](./diagnostics.md#domain-readiness)를 참고하세요.

### 커스텀 라우트 {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

커스텀 라우트는 동일한 HTTP 트랜스포트에서 Netron으로 노출된 서비스와 나란히 동작합니다.

## 데몬 설정 — `IDaemonConfig`(프로젝트 설정 아님) {#daemon-config--idaemonconfig-not-project-config}

경로, 포트, 역할, 클러스터, 시크릿, 헬스 모니터 등 데몬 자체의 설정은 `omnitron.config.ts`에 **없습니다**. 기본값은 내장되어 있습니다([데몬 / 설정 기본값](./daemon.md#daemon-configuration) 참고). 지원되는 인스턴스 정책은 `~/.omnitron/config.json`(또는 선택한 `OMNITRON_HOME`)에 영구 저장하세요. CLI 플래그와 환경 변수는 명시적으로 노출하는 설정만 재정의합니다. 이들은 런타임 동적 변경이 아닌 시작 시점 설정입니다.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

인스턴스 수준 설정 세 가지는 `IDaemonConfig` 자체가 아니라 `SavedDaemonConfig`(`~/.omnitron/config.json`)에 저장됩니다. Console 서버를 자동으로 시작할지 여부인 `webapp?: boolean`, S3 호환 아티팩트 저장소인 `releaseStore?: ReleaseStoreConfig`(`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`), 그리고 `omnitron storage roots`로 저장되는 인스턴스 로컬 파일시스템 식별자인 `storageRoots?: StorageRootPolicy`입니다. `storageRoots`는 초기에 `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, `OMNITRON_STORAGE_SCRATCH_ROOT`를 통해 시드할 수 있으며, RPC에 노출되는 데몬 설정에는 절대 병합되지 않고, 가상 모드로 구성된 관리형 마스터에서 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)도 활성화합니다.

### 데이터베이스 백업 정책 {#database-backup-policy}

다른 설정과 비공개 파일 권한을 유지하면서 이 필드를 데몬의 기존 `config.json`에 병합하세요.

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

값은 밀리초 단위의 양의 정수이며 최대 `86400000`(24시간)입니다. 생략하면 30분이 선택됩니다. 스트림, 압축, 내구성 있는 파일 게시를 포함하여 각 로컬 또는 Docker PostgreSQL 덤프와 복원에 동일한 시간 예산이 적용됩니다. 유효하지 않은 값이 설정되면 백업 RPC와 스케줄이 활성화되기 전에 시작을 거부합니다. S3 객체 전송과 Tor 아카이브에는 이 설정이 사용되지 않습니다.

변경된 정책은 계획된 재시작이나 검토된 [백엔드 교체](./backend-handoff.md)를 통해 로드하세요. 유효한 `databaseTimeoutMs`와 마지막 예약 실행 결과는 `omnitron backup schedules --json`으로 확인할 수 있습니다. 제한 시간에는 커져가는 아카이브를 기록하는 시간도 포함됩니다. 만료 시 진단 정보에는 해당 단계와 처리된 아카이브 바이트 수가 보고됩니다. gzip 덤프의 경우 이 수치는 압축된 바이트 수이며, PostgreSQL은 압축되지 않은 전송 진행률을 별도로 보고합니다. 시간 예산을 늘릴 때는 스토리지에 전체 아카이브를 저장할 여유 공간이 있는지 확인하세요. 복원이 만료되기 전에 적용된 SQL은 데이터베이스에 남을 수 있습니다. [백업 및 복원](./cli.md#backups)을 참고하세요.

#### 예약된 덤프에서 로컬 데이터베이스 제외 {#scheduled-database-exclusions}

0.4.13 소스에서는 데몬의 `config.json`에 `backups.scheduledDatabaseExclusions`가 추가되었습니다. 정확한 `project/stack/database` 대상 목록으로 설정하세요. `project/stack`을 지정한 항목은 이 호스트의 해당 스택에 있는 모든 PostgreSQL 데이터베이스에 적용됩니다. 예를 들어 개발자는 기존 시간별 스케줄이 다른 데이터베이스를 계속 보호하도록 두면서 재현 가능한 캐시와 임시(scratch) 환경을 제외할 수 있습니다.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

목록을 생략하거나 비워 두면 대상이 되는 모든 데이터베이스가 포함됩니다. 데몬은 시작 시 예약된 `all`, `full` 및 단일 데이터베이스 실행에 이 정책을 적용합니다. 컨트롤 플레인, 데몬 상태 및 기타 리소스 백업은 기존 범위를 그대로 유지합니다. 검토된 재시작이나 백엔드 교체 후 `omnitron backup schedules --json`을 실행하면 로드된 제외 항목, 해당 항목이 적용되는 접근 가능한 데이터베이스, 각 실행에 기록된 제외 내역이 표시됩니다. 수동 백업과 복원은 여전히 기록된 데이터베이스 원본을 사용합니다. 예약된 로테이션은 제외된 데이터베이스에 속한 아카이브를 유지하며, 기록된 원본이 제외 조건과 일치할 수 있는 이전 아카이브도 보존합니다. 다른 데이터베이스는 정상적인 로테이션을 유지합니다.

## 런타임 DTO(RPC 반환값) {#runtime-dtos-returned-by-rpc}

이 구조들은 `omnitron status` JSON 출력과 웹앱 데이터에 나타납니다.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts`에 정의되어 있으므로 정확한 필드 구조는 해당 파일을 참고하세요(`AggregatedHealthDto.apps[name]`에는 선택적 `observedAt`도 포함됩니다). CLI와 웹앱은 타입이 지정된 `DaemonClient`를 통해 이를 직접 소비합니다.

## 검증 {#validation}

`defineSystem()`은 모듈 로드 시 `validateProcessTopology`(`@omnitron-dev/omnitron` 및 `@omnitron-dev/omnitron/config`에서도 내보냄)를 사용하여 동기적으로 유효성을 검사합니다.

| 검사 항목 | 발생 예외 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` 누락 또는 문자열이 아님 | `DefineSystemError` |
| `processes`가 비어 있음 | `DefineSystemError('At least one process must be defined')` |
| 일반 객체가 아니거나 열거 불가능한 프로세스 디스크립터 | `DefineSystemError` (`validateProcessTopology`) |
| `name`이 없는 프로세스 | `DefineSystemError('Every process must have a name')` |
| `module`이 없는 프로세스 | `DefineSystemError('Process X must have a module path')` |
| 중복된 프로세스 이름 | `DefineSystemError('Duplicate process name X')` |
| 1–65535 범위의 정수가 아닌 HTTP 포트 | `DefineSystemError('Process X has invalid HTTP port N')` |
| 1–65535 범위의 정수가 아닌 WebSocket 포트 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1`인 상태에서 고정 HTTP/WS 포트를 사용하거나 바인딩 주소가 겹침(`0.0.0.0`, `[::]`, 정규화된 IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| 잘못된 오토스케일링 범위(`2 <= instances <= maxInstances`를 충족해야 함) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1`과 함께 `activation: 'after-ready'`를 사용하거나, `hooks.prepare`가 누락되었거나, `afterStart`와 함께 사용됨 | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS 포트가 없는 프로세스에 `rateLimit`이 설정되었거나 직렬화할 수 없는 정책임 | `DefineSystemError` (`validateRateLimits`) |

유효하지 않은 설정은 `import('bootstrap.js')` 단계에서 실패하며, 데몬이 오류를 반환하고 앱을 `errored` 상태로 표시합니다.

## 로더 동작 {#loader-behaviour}

`loader.ts`의 `loadEcosystemConfig(cwd)`는 **`cwd` 바로 내부**에 있는 `omnitron.config.ts`, `omnitron.config.js`, `omnitron.config.mjs`를 확인하며 상위 디렉터리를 탐색하지 않습니다. `omnitron up` 실행 시 확인 순서는 다음과 같습니다.

1. 명시적인 `--config <path>`.
2. 프로젝트 레지스트리의 명시적인 `--project <name>`.
3. `cwd`와 일치하는 등록된 프로젝트(`cwd` 바로 아래의 `omnitron.config.ts`).
4. 첫 번째로 등록된 프로젝트, 그다음 `loadEcosystemConfig(cwd)`.

프로젝트 디렉터리의 `omnitron.stacks.json`에 저장된 사용자 정의 스택은 `omnitron.config.ts`의 선언 아래에 병합됩니다(이름 충돌 시 `config.stacks`가 우선합니다). `@omnitron-dev/omnitron/config`는 또한 `createOmnitronConfigSchema(z)`(`config/default.json`의 `omnitron` 블록용 Zod 검증기), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION`, `DAEMON_SERVICE_ID`를 내보냅니다.

`IEcosystemAppEntry`의 `cwd`는 앱을 선언한 설정 파일의 디렉터리로 자동 설정되므로, 앱 항목 내부의 상대 경로는 데몬의 작업 디렉터리가 아닌 프로젝트 루트를 기준으로 해석됩니다. 수동으로 재정의해야 하는 경우는 드뭅니다.

## 권장 디렉터리 구조 {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — 컴파일된 아티팩트
  - `ingest/`
- `infra/`
  - `nginx/` — 게이트웨이 설정 (ecosystem.gateway에서 참조)
- `package.json`
:::

## 안티패턴 {#anti-patterns}

- **`omnitron.config.ts`에 시크릿을 넣는 것.** 이 파일은 저장소에 커밋됩니다. `omnitron secret set`을 사용하고 앱 내부에서 `process.env`를 통해 읽어야 합니다.
- **동일한 앱에 `bootstrap`과 `script`를 혼용하는 것.** 둘 중 하나만 선택해야 합니다. 새 코드에는 `bootstrap`을, 레거시 클래식 앱에만 `script`를 사용합니다.
- **스택 전반에 포트 번호를 하드코딩하는 것.** dev / staging 환경이 하나의 호스트에서 공존할 수 있도록 `portOffsets`를 사용합니다.
- **`topology.expose` 없이 `instances > 1`을 사용하는 것.** `expose`가 없으면 풀 워커가 형제 프로세스에 보이지 않습니다. `expose`를 추가하거나 풀을 제거해야 합니다.
- **모든 곳에 `critical: true`를 설정하는 것.** 이렇게 하면 재시작 루프가 소진될 때마다 앱이 `crashed`로 표시되고 슈퍼바이저로 에스컬레이션됩니다(데몬이나 관련 없는 앱을 종료하지 않고 `one_for_all` / `rest_for_one` 정책에 따라 형제 자식 프로세스를 종료합니다). `critical`은 해당 프로세스나 앱이 없을 때 스택 전체가 실제로 무효화되는 경우에만 사용해야 합니다.
- **`OmnitronAppConfig`를 사용하는 대신 `config/default.json`을 직접 편집하여 인프라를 추가하는 것.** 스키마는 검증되므로 선언적 방식이 올바른 방법입니다.

## 대화형 SSH 정책 {#interactive-ssh-policy}

`IDaemonConfig.terminal`은 프로그래밍 방식으로 데몬을 생성하거나 시작할 때(`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, `disconnectTimeoutMs`를 받습니다. 이 설정은 `omnitron.config.ts`에서 읽지 않습니다. [SSH 정책 표 및 기본값](./terminal.md#session-lifetime-and-limits)을 참고하십시오.

## 파일 워크스페이스 내보내기 {#file-workspace-exports}

`~/.omnitron/config.json`의 `files`는 노드별 관리자 파일 접근을 구성하며, 프로젝트 에코시스템 설정이 아닙니다. 이를 생략하면 데몬의 OS 권한 범위 내에서 `/` 파일 시스템이 노출됩니다. 내보내기를 비활성화하려면 `enabled: false` 또는 `roots: []`로 설정하십시오. 명시적인 `roots` 배열을 지정하면 기본값이 `{ id, label, path, readOnly?, protectedPaths? }` 항목들로 대체됩니다(루트당 최대 128개의 루트 상대 경로 기반 보호 경로 지정 가능). 설정 예시와 제한 사항은 [파일 워크스페이스](./files.md#configure-access-per-node)를 참고하십시오.

## 참고 항목 {#see-also}

- [아키텍처](./architecture.md) — 이 설정들이 제어하는 대상
- [데몬](./daemon.md) — 자체 설정 및 수명 주기
- [오케스트레이터](./orchestrator.md) — 실행 시 `defineSystem`이 변환되는 형태
- [인프라](./infrastructure.md) — `OmnitronAppConfig` 심층 분석
- [CLI](./cli.md) — 이 설정을 읽는 명령어
