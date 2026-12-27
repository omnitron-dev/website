---
sidebar_position: 5
id: "ko/omnitron/orchestrator"
slug: "/ko/docs/omnitron/orchestrator"
title: "오케스트레이터"
description: "앱별 실행 파이프라인 — 부트스트랩, 포크, 감시, 핸드오프."
locale: "ko"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# 오케스트레이터 {#orchestrator}

오케스트레이터는 데몬의 앱별 실행 파이프라인입니다. 데몬이 앱을 **언제** 시작할지 결정한다면, 오케스트레이터는 **어떻게** 시작할지를 담당합니다. 부트스트랩 위치를 찾고, 필요한 경우 TypeScript를 컴파일하며, 의존성을 해결하고, 적절한 자식 프로세스를 포크(fork)하며, DI를 연결하고, 개발 모드에서 파일 워처를 붙이며, 크래시를 감독하고, 깔끔하게 종료합니다.

`src/orchestrator/` 기준으로 검증되었습니다:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 최상위 서비스
- `app-handle.ts` — 앱별 슈퍼바이저 상태
- `bootstrap-loader.ts` — bootstrap.{js,ts} 탐색 및 로드
- `bootstrap-process.ts` — 앱별 부트스트랩 진입점(클래식 모드)
- `module-worker-process.ts` — 프로세스별 진입점(워커 모드)
- `classic-launcher.ts` — 클래식 모드 부트스트랩 포크
- `ts-compiler.ts` — JIT TypeScript 컴파일
- `file-watcher.ts` — 개발 모드 핫 리로드
- `dependency-resolver.ts` — 토폴로지 기반 시작 순서 결정
- `service-router.ts` — 앱으로의 RPC 라우팅
- `process-janitor.ts` — 고아 및 좀비 프로세스 회수
- `build-service.ts` — 프로덕션 번들 / 타르볼
:::

## 두 가지 실행 모드 {#two-launch-modes}

오케스트레이터는 두 가지 서로 다른 앱 실행 형태를 지원합니다. 모드는 앱의 `defineSystem(...)` 형태와 `bootstrap.{js,ts}` 내보내기(export)에 의해 결정됩니다.

### 클래식 모드 {#classic-mode}

단일 자식 프로세스가 앱의 `bootstrap.{js,ts}`를 처음부터 끝까지 실행합니다. 부트스트랩은 모든 `Application`, 모든 `@Module`, 그리고 내부 하위 프로세스 관리를 생성할 책임을 집니다.

| 특성 | 동작 |
| --- | --- |
| 포크 수 | 앱당 1개 |
| 메모리 | 모든 Titan 모듈이 단일 프로세스에 위치 |
| 부팅 시간 | 비교적 김 — 모든 항목을 로드함 |
| 사용 사례 | 레거시 앱, 모놀리스 스타일 서비스 |
| 크래시 동작 | 앱 전체 단위; 부트스트랩 전체가 종료되며 데몬이 이를 재시작함 |

### 모듈 워커 모드 (새 앱의 기본값) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})`에 선언된 각 `IProcessEntry`마다 하나의 자식 프로세스가 실행됩니다. 각 자식 프로세스는 해당 프로세스의 모듈 파일**만** 임포트(import)하고 `Application.create(module)`을 직접 실행합니다.

| 특성 | 동작 |
| --- | --- |
| 포크 수 | N개 — 각 `IProcessEntry`당 1개(× `instances`) |
| 메모리 | 프로세스별 최소 사용량 — 해당 모듈이 사용하는 항목만 로드 |
| 부팅 시간 | 프로세스별로는 더 짧음; 전체 합계는 비슷할 수 있으나 병렬화 가능 |
| 사용 사례 | 최신 멀티 프로세스 앱, 워커 풀, 격리 요구 사항 |
| 크래시 동작 | 프로세스별 단위; 데몬이 실패한 프로세스만 재시작함 |

오케스트레이터는 부트스트랩이 `processes: [...]`를 포함한 `defineSystem()` 결과를 내보내는지(모듈 워커 모드) 아니면 클래식 단일 앱 모듈을 내보내는지(클래식 모드)에 따라 모드를 자동으로 선택합니다.

## 앱 핸들 {#app-handle}

`AppHandle`은 오케스트레이터 내부에 유지되는 앱별 슈퍼바이저 레코드입니다. 다음과 같은 정보를 담고 있습니다:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

앱당 하나의 `AppHandle`이 생성됩니다. 핸들은 재시작 후에도 유지되며, `childProcess` / `supervisor` 참조는 매번 재실행할 때마다 교체됩니다.

## 실행 파이프라인 {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

준비(ready) 핸드셰이크는 필수입니다. 최소 하나의 자식 프로세스가 준비 완료를 보고하기 전까지 데몬은 앱을 "실행 중(running)" 상태로 간주하지 않습니다.

## 부트스트랩 로더 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

앱의 부트스트랩 모듈을 찾아 로드합니다. 탐색 순서는 다음과 같습니다:

1. `IEcosystemAppEntry.bootstrap`에 지정된 명시적 경로.
2. `<cwd>/dist/bootstrap.js` (프로덕션 빌드).
3. `<cwd>/src/bootstrap.ts` (개발 모드 — TS 컴파일러 필요).

소스가 TypeScript인 경우 내장된 TS 컴파일러를 거칩니다. 소스가 이미 컴파일된 JS인 경우에는 직접 `import`합니다.

## TS 컴파일러 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

선언 리더(declaration reader)는 워커를 시작하기 전에 일반 Node가 최신 토폴로지를 검사할 수 있도록 TypeScript 부트스트랩 정의를 esbuild로 컴파일합니다. 선언 읽기, 워커 빌드, 감시 기반 재빌드는 모두 `runtime-package-resolution.ts`를 공유합니다:

- TypeScript 워크스페이스 의존성은 상대 임포트, 데코레이터, 생성자 매개변수 프로퍼티와 함께 컴파일됩니다. ESM 전용 패키지 export도 정상 동작합니다.
- 컴파일된 SDK 및 레지스트리 패키지는 외부(external)로 유지되어, 설치된 모듈 및 DI 동일성(identity)을 보존합니다. 라이브러리의 비공개 의존성 버전을 포함해 각 임포트는 원래 패키지에서 선택된 의존성을 그대로 유지합니다.
- 외부 경로는 **물리적 출력 디렉터리**를 기준으로 합니다. 등록된 프로젝트는 디렉터리 심볼릭 링크일 수 있으며, Node는 출력 파일을 임포트할 때 해당 심볼릭 링크를 해석합니다. 논리적(lexical) 경로 깊이를 사용하면 유효하지 않은 의존성 경로가 생성됩니다. 또한 ESM 경로는 URL 인코딩을 통해 공백, `#`, `%` 문자를 보존합니다.

개발 스택을 검증할 때는 물리적 체크아웃 경로뿐만 아니라 심볼릭 링크를 포함한 등록된 경로를 통해 검증해야 합니다. 초기 실행, 감시 기반 재빌드를 트리거하는 공유 라이브러리 수정, 그리고 감시(watch)를 비활성화한 후의 새로운 수동 재시작을 모두 확인하세요. 이를 통해 상주 오너(resident owner)가 사용하는 것과 동일한 컴파일 정책을 점검할 수 있습니다.

> 이 모듈은 `@deprecated` 상태이며, 모든 진입점을 사전 번들링하는 `BuildService`로 대체되었습니다. 부트스트랩 로더 폴백 및 클래식 런처와의 호환성을 위해 유지되고 있습니다.

| 동작 | 시점 |
| --- | --- |
| 새 컴파일 | 콜드 스타트; 캐시 미스(소스 mtime 기준) |
| 캐시된 출력 재사용 | 마지막 컴파일 이후 소스 `mtime`이 변경되지 않은 경우 |
| 컴파일 오류 | 예외를 발생시켜 호출자에게 전달됨 |
| 소스 맵 | 생성하지 않음 (`sourcemap: false`) |
| 출력 위치 | 소스 옆에 `<name>.omnitron-compiled.mjs` (gitignore 대상)로 생성되며, 데몬 경로에서는 임포트 후 링크 해제(unlink)됨 — 전역 캐시 디렉터리 없음 |

## 의존성 리졸버 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

각 프로세스의 `topology` 선언(`expose` / `access`)이 나타내는 토폴로지 그래프를 읽습니다. **프로바이더(provider)**가 **컨슈머(consumer)**보다 먼저 시작되도록 시작 순서를 계산합니다:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }`를 선언한 프로세스는 `SomeService`에 대해 `topology: { expose: true }`를 선언한 프로세스가 준비될 때까지 대기합니다. 순환 의존성은 부팅 시 감지되어 설정 오류로 보고됩니다.

## 서비스 라우터 — `service-router.ts` {#service-router--service-routerts}

오케스트레이터와 개별 앱 프로세스 간에 RPC 호출을 라우팅합니다. 데몬의 `exec({name, service, method, args})` 요청이 도착하면 라우터는 다음을 수행합니다:

1. 앱 이름으로 `AppHandle`을 조회합니다.
2. (탐색된 서비스 맵을 통해) 앱 내에서 요청된 서비스를 호스팅하는 프로세스를 찾습니다.
3. 해당 프로세스의 Netron 트랜스포트를 통해 호출을 프록시합니다.
4. 결과를 반환합니다.

풀 모드(`instances > 1`)의 경우, 라우터는 PM 풀의 `execute()`를 통해 요청을 전달하며, 이는 P2C(power-of-two-choices) 정책을 사용하여 인스턴스 간 로드 밸런싱을 수행합니다.

## 파일 워처 — `file-watcher.ts` {#file-watcher--file-watcherts}

개발 모드(또는 앱의 `watch`가 활성화된 경우)에서 오케스트레이터는 chokidar가 아닌 Node의 네이티브 `fs.watch({ recursive: true })`를 기반으로 구축된 앱별 `FileWatcher`를 실행합니다. 파일이 변경되면:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

동작 기준:

- **부트스트랩 모드 앱은 `fs.watch`를 완전히 건너뜁니다.** 이러한 앱의 임포트 그래프는 번들에 기여하는 파일을 정확히 알고 있는 `BuildService`(esbuild `context.watch`)에 의해 정밀하게 감시됩니다. 그 위에 동일한 트리에 대해 `fs.watch`를 함께 실행하면 중복되고 시차가 있는 재시작 트리거가 발생합니다(개발 모드 재시작 폭주의 주요 원인).
- **클래식 / 비부트스트랩 앱**에는 `fs.watch` 워처가 적용되며, 변경이 감지되면 디바운스(debounce) 후 `restartApp`을 호출합니다.
- 감시 디렉터리가 존재하지 않을 경우 warn이 아니라 **error** 수준으로 기록됩니다(그렇지 않으면 핫 리로드가 조용히 깨지기 때문입니다).

기본 디바운스 시간은 **300 ms**이며, `watch` 설정을 통해 앱별로 재정의할 수 있습니다. 에디터 저장 시 여러 이벤트가 동시에 발생하는 경우가 많으므로, 워처는 한 윈도우 내의 연속 이벤트를 단일 재시작으로 병합합니다.

## 클래식 런처 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

얇은 래퍼인 `bootstrap-process.js`를 포크하고 준비(ready) 핸드셰이크를 기다립니다. 다음 항목들을 관리합니다:

- 로그 수집을 위한 stdio 파이핑.
- 시그널 전달(`SIGTERM` → 자식 프로세스).
- 종료 코드(exit-code) 관찰을 통한 크래시 감지.
- 앱별 크래시 재시작 백오프(backoff) 타이머.

## 모듈 워커 진입점 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 워커 런타임이 각 모듈 기반 토폴로지 항목(`IProcessEntry`당 하나)마다 인스턴스화하는 범용 `@Process` 호환 클래스입니다. 오케스트레이터는 이 파일을 직접 포크하지 않고 PM `ProcessSupervisor`를 통해 연결합니다. 각 워커는 다음을 수행합니다:

1. `init(bootstrapPath, processName)`을 통해 `bootstrapPath` + `processName`을 전달받습니다.
2. 부트스트랩 정의를 로드하여 일치하는 `IProcessEntry`를 찾습니다.
3. 프로세스의 `module` 파일을 임포트합니다.
4. 모듈의 메타데이터에서 `@Service` 데코레이터가 적용된 프로바이더를 탐색합니다.
5. 해당 항목의 모듈로 Titan `Application`을 생성합니다.
6. 라이프사이클(`onInit` → `onStart`)을 실행합니다.
7. Netron RPC를 통해 서비스의 메서드를 노출하고 준비 완료를 보고합니다.

핵심 불변 조건: 자식 프로세스는 전체 부트스트랩이 아니라 `IProcessEntry.module`에 선언된 **단일 모듈 파일만** 임포트하므로, 10개의 프로세스를 가진 앱은 서로 겹치지 않는 10개의 코드 하위 집합을 로드합니다.

## Titan 동일성과 설치된 애플리케이션 경로 {#titan-identity-and-installed-application-paths}

애플리케이션과 부트스트랩 어댑터는 동일한 물리적 Titan 설치를 해석(resolve)해야 합니다. 같은 버전이라도 두 개의 사본은 서로 다른 `Container` 클래스를 내보냅니다. 의존성 주입에서 동일성 불일치(identity mismatch)가 보고되면, 시작 진단 정보에서 두 경로를 모두 확인하고 애플리케이션의 고정(frozen) 설치 상태를 복원하세요.

결합(coupled) 데몬과 상주(resident) 데몬 모두 애플리케이션의 현재 의존성에서 어댑터를 해석합니다. 새로운 리더(reader)는 애플리케이션 세대당 한 번 실행되므로, 단일 프로세스와 풀 워커가 선택된 어댑터를 공유합니다. 손상된 어댑터나 서로 다른 Titan 설치가 감지되면 실행이 차단됩니다. Titan만 설치되어 있는 경우, 애플리케이션은 동일한 Titan을 해석하는 오너(owner) 어댑터를 사용할 수 있습니다.

또한 결합 모드는 프레임워크 패키지가 설치되거나 선언되지 않은 일반 부트스트랩도 허용합니다. 이 경우 데몬이 자체 어댑터를 제공합니다.

이 동작은 `omnitron status --json` 및 공유 데몬 상태 API의 `execution.ownerCapabilities`에서 보고되는 오너 기능 `applicationRuntimeResolution: 1`로 표시됩니다. 구버전 오너는 애플리케이션 재시작 간에 Node 패키지 해석 결과를 캐시로 유지할 수 있습니다. 그 결과 동일한 절대 부트스트랩 경로 아래에서 `node_modules`를 교체하면 새 애플리케이션에 대해 이전 어댑터가 실행될 수 있습니다. 백엔드만 업데이트해서는 오너의 리졸버가 업데이트되지 않습니다. 일관된 이전 애플리케이션 SDK를 복원하거나, 애플리케이션 일시 중지 및 롤백을 포함한 검증된 오너 전환을 준비하세요.

개발용 SDK를 업데이트할 때는 영향을 받는 소스 워처와 애플리케이션만 일시 중지하고, 일반적인 고정(frozen) 의존성 설치를 수행한 뒤, Omnitron을 통해 해당 애플리케이션을 재시작하여 진입점을 다시 빌드하세요. 다른 프로젝트의 워처 선택 상태는 그대로 유지해야 합니다. 원래 선택 상태를 복원하기 전에 준비(readiness) 상태를 확인하세요. 검증 과정에서는 단일 상주 오너 환경에서 업그레이드와 롤백을 모두 테스트해야 합니다. 새 셸에서 임포트가 성공하더라도 기존 오너의 캐시된 해석 이력까지는 검증되지 않기 때문입니다.

설치된 애플리케이션의 경우, 각 코드 리비전과 그 의존성을 서로 다른 물리적 디렉터리에 보관하세요. 프로젝트의 등록 경로와 상태 경로는 유지해야 합니다. 기존 오너를 통해 새 실행을 검증하고, 일반 애플리케이션 시작을 반복 확인하며, 이전 설치로의 복귀도 테스트하세요. 예약된 작업(scheduled job)이 자체 인터프리터를 실행하는 경우 작업 명령을 별도로 확인하세요. 일반적인 로컬 개발 스택은 작업 트리(working tree)를 실행합니다.

## 프로세스 재니터 — `process-janitor.ts` {#process-janitor--process-janitorts}

다음 대상을 정리(reap)하는 백그라운드 스윕 작업입니다:

- **고아 프로세스(Orphans)** — `AppHandle`이 더 이상 존재하지 않는 자식 프로세스입니다(예: 생성 도중 데몬이 강제 종료된 경우).
- **좀비 프로세스(Zombies)** — 종료되었지만 종료 상태가 회수되지 않은 자식 프로세스입니다.

주기적으로 실행되며, 정상적인 자식 프로세스를 종료할 만큼 공격적으로 동작하지 않습니다. 재니터가 존재하므로 데몬이 재시작되더라도 고아 자식 PID 누수가 남지 않습니다.

## 빌드 서비스 — `build-service.ts` {#build-service--build-servicets}

각 프로세스 진입점을 (esbuild를 통해) 앱의 `.omnitron-build/` 디렉터리에 사전 번들링하여, 데몬이 실행할 때마다 소스를 다시 컴파일하는 대신 컴파일된 단일 `bootstrap.js`를 임포트할 수 있도록 합니다. 이는 런타임 번들링 경로이며, 부트스트랩 모드 핫 리로드에 사용되는 esbuild 임포트 그래프 워처도 구동합니다.

> `omnitron deploy build <app>`용 배포 **타볼(tarball)**은 별도의 경로를 따릅니다. 앱의 `pnpm build`를 실행하고 워크스페이스 의존성을 확인하며 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`를 기록하는 `ArtifactBuilder`(`src/project/artifact-builder.ts`)를 거칩니다. CLI는 아티팩트 경로, 버전, 크기 및 체크섬을 보고합니다.

## 리로드 시맨틱 {#reload-semantics}

`omnitron reload <app>`은 **우아한(graceful)** 재시작을 트리거합니다:

- **모듈 워커(module-worker) 모드**: 워커가 하나씩 순환 교체되며, 전체 과정에서 풀 크기가 유지되고 요청 손실이 발생하지 않습니다.
- **클래식(classic) 모드**: 새 부트스트랩이 나란히 포크되고, 기존 부트스트랩에 드레인 시그널(`SIGTERM`)이 전송되며, 새 부트스트랩이 준비 완료를 보고하면 역할을 넘겨받습니다.

리로드(reload)는 재시작(restart)과 다릅니다. 재시작은 먼저 모든 프로세스를 중지하므로 다운타임 구간이 발생하지만, 리로드는 전체 과정에서 처리 용량을 온라인 상태로 유지합니다.

## 감시 제어 (운영자 API) {#watch-control-operator-api}

`OmnitronDaemon` 서비스는 다음을 노출합니다:

| 메서드 | 효과 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})` | 나열된 앱의 파일 감시를 시작합니다(생략 시 전체 앱) |
| `disableWatch()` | 모든 파일 워처를 중지합니다 |
| `getWatchStatus()` | `{ enabled, apps: [{name, directory}] }` |

CLI는 `omnitron up`의 `--no-watch` 플래그를 통해 이를 암시적으로 노출하며, 런타임에는 재시작 없이 전환할 수 있습니다.

## 앱별 관측 가능성 {#per-app-observability}

실행된 각 앱은 다음을 보고합니다:

- **stdio 로그** → 데몬의 로그 수집기(log-collector) 서비스가 수집합니다.
- **프로세스 메트릭**은 데몬이 샘플링합니다. 워커 샘플은 인증된 복제 아웃박스(replication outbox)를 통해 컨트롤러에 도달합니다.
- **헬스 프로브(Health probes)** → 데몬의 헬스 스케줄러가 가져갑니다(pull).
- **준비 / 종료(Ready / shutdown)** → 포크 채널상의 IPC 핸드셰이크를 통해 처리됩니다.

오케스트레이터가 모든 포크를 계측하므로 이러한 시그널은 자동으로 동작합니다. 앱은 `titan-health` / `titan-metrics` 모듈을 로드하는 것 외에 별도로 연결 작업을 할 필요가 없습니다.

## 장애 복구 {#failure-recovery}

| 증상 | 오케스트레이터 응답 |
| ---------------------------------- | -------------------------------------------------------------- |
| 자식 프로세스가 0이 아닌 코드로 종료됨 | 재시작 정책 적용, 백오프, `restarts++` 영속화 |
| 자식 프로세스의 준비 핸드셰이크 시간 초과 | 시작 실패로 처리, 백오프, `maxRestarts`까지 재시도 |
| 컨테이너 식별자 불일치 | 오류 표면화, 앱을 `crashed`로 표시, 자동 재시도 안 함 |
| TS 컴파일 오류 | 오류 표면화, 개발 모드인 경우 다음 저장 시 워처가 다시 시도 |
| 부트스트랩 모듈을 찾을 수 없음 | `crashed`로 표시, 로더에서 발생한 오류 표면화 |
| 재니터가 고아 프로세스를 발견함 | 고아 프로세스에 `SIGKILL` 전송, 로그 기록 |

## 안티패턴 {#anti-patterns}

- **클래식 모드에서 수많은 `@Module`을 포함한 거대한 단일 부트스트랩 구성.** 하나의 프로세스에 모든 것을 로드합니다. 관심사별로 하나의 프로세스를 두는 모듈 워커 모드를 권장합니다.
- **충돌한 앱을 제거하기 위해 데몬 상태 DB를 직접 수정하는 행위.** 해당 애플리케이션을 처리하려면 `omnitron stop project/stack/app`을 사용하십시오.
- **프로덕션에서의 파일 워처 사용.** CPU를 낭비하고 설정 푸시 시 프로덕션 환경이 의도치 않게 핫 리로드될 위험이 있습니다. 프로덕션 에코시스템에서는 `watch.enabled: false`를 설정해야 합니다.
- **순환 토폴로지 선언.** 의존성 리졸버가 순환을 감지하면 시작을 거부합니다. 순환을 끊도록 리팩터링하십시오(보통 양쪽에서 임포트하는 공유 인터페이스 모듈을 도입합니다).
- **하나의 앱에서 클래식 모드와 워커 모드를 혼용하는 행위.** 하나만 선택하십시오. 오케스트레이터는 두 모드를 나란히 실행할 수 있지만 이는 앱 간에만 해당하며, 단일 앱 내에서는 모드가 전역으로 적용됩니다.

## 중지 확인(Stop acknowledgements) {#stop-acknowledgements}

애플리케이션은 슈퍼바이저, 클래식 프로세스 그룹 및 토폴로지 풀이 모두 종료를 확인한 후에만 `stopped`로 표시됩니다. 실패한 풀은 복구를 위해 핸들을 유지합니다. 클래식 런처는 Titan의 프로세스 종료 헬퍼를 사용하며, 시그널을 전송했거나 대기가 만료된 것만으로는 성공적인 중지로 처리될 수 없습니다.

인프라 해체(teardown)는 실패한 컨테이너를 보고하며, 제거가 성공할 때까지 스택 소유권과 포트 예약을 유지합니다. Xec Docker 어댑터는 이름을 불변 컨테이너 ID로 확인하고 제거 후 부재를 검증합니다. 이름이 교체되었거나, 데몬을 사용할 수 없거나, 요청이 거부된 경우는 명시적인 실패입니다.

Xec Docker 어댑터는 요청된 중지 유예 기간을 준수하고 전송 확인 응답(acknowledgement)을 기다릴 시간을 허용합니다. 기한이 만료되면 결과는 알 수 없는 상태가 됩니다. 재시도하거나 에스컬레이션하기 전에 원래 ID로 컨테이너를 검사하십시오.

RPC 서비스 철회(withdrawal)도 확인 절차의 일부입니다. 철회에 실패하면 프로세스 종료가 계속 실행되는 동안 재시도를 위해 라우터를 유지합니다. 파괴된 풀은 지연된 백그라운드 생성(spawn)을 거부하며, 파괴는 최종 상태입니다.

소유자(owner)는 프로젝트/스택별로 FULL 내구성 SQLite 펜스(fence)를 저장합니다. 이는 중지를 정확한 핸들 세대와 작업 식별자에 바인딩합니다. 자동 재개(automatic resume)로는 의도적인 중지를 해제할 수 없습니다. 컨트롤러/노드 수신 확인, 롤아웃 사전 조건 및 잔여 할당 제한에 대해서는 [확인된 스택 중지](./projects.md#confirmed-stack-stops)를 참조하십시오.

## 참고 항목 {#see-also}

- [데몬](./daemon.md) — 오케스트레이터를 호출하는 주체
- [아키텍처](./architecture.md) — 오케스트레이터의 위치
- [titan-pm](../titan/modules/pm.mdx) — 오케스트레이터가 기반으로 삼는 프로세스 매니저
- [서비스 레퍼런스](./services-reference.md) — `OmnitronDaemon.exec`가 라우팅되는 서비스 라우터
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
