---
sidebar_position: 5
id: "ko/omnitron/orchestrator"
slug: "/ko/docs/omnitron/orchestrator"
title: "오케스트레이터"
description: "부트스트랩, 포크, 감시, 핸드오프까지 앱별 실행 파이프라인입니다."
locale: "ko"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# 오케스트레이터 {#orchestrator}

오케스트레이터는 데몬의 앱별 실행 파이프라인입니다. 데몬이 앱을 **언제** 시작할지 결정하면, 오케스트레이터는 **어떻게** 실행할지를 담당합니다. 부트스트랩 위치 탐색, 필요시 TypeScript 컴파일, 의존성 해석, 적절한 자식 프로세스 포크, DI 연결, 개발 환경에서의 파일 감시자 연결, 충돌 감시, 그리고 깔끔한 종료까지 모두 처리합니다.

`src/orchestrator/` 기준으로 검증되었습니다:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 최상위 서비스
- `app-handle.ts` — 앱별 슈퍼바이저 상태
- `bootstrap-loader.ts` — `bootstrap.{js,ts}` 탐색 및 로드
- `bootstrap-process.ts` — 앱별 부트스트랩 진입점(클래식 모드)
- `module-worker-process.ts` — 프로세스별 진입점(워커 모드)
- `classic-launcher.ts` — 클래식 모드 부트스트랩 포크
- `ts-compiler.ts` — JIT TypeScript 컴파일
- `file-watcher.ts` — 개발 환경 핫 리로드
- `dependency-resolver.ts` — 토폴로지 기반 시작 순서 결정
- `service-router.ts` — 앱으로의 RPC 라우팅
- `process-janitor.ts` — 고아 및 좀비 프로세스 회수
- `build-service.ts` — 프로덕션 번들 / 타르볼
:::

## 두 가지 실행 모드 {#two-launch-modes}

오케스트레이터는 서로 다른 두 가지 앱 실행 형태를 지원합니다. 모드는 `IEcosystemAppEntry` 선언에 따라 엄격하게 결정됩니다. `bootstrap`을 설정한 항목은 **부트스트랩(모듈 워커) 모드**로 실행되고, `script`를 설정한 항목은 **클래식 모드**로 실행됩니다.

### 클래식 모드 {#classic-mode}

단일 자식 프로세스가 분리된(detached) 프로세스 그룹에서 항목의 `script` 파일을 직접 실행합니다. 해당 진입점은 모든 `Application`, 모든 `@Module`, 그리고 내부 하위 프로세스 관리를 생성할 책임을 집니다.

| 특성                           | 동작                                               |
| ------------------------------ | -------------------------------------------------- |
| 포크 수                        | 앱당 1개                                           |
| 메모리                         | 모든 Titan 모듈이 단일 프로세스에 상주             |
| 부팅 시간                      | 더 김 — 모든 것을 한 번에 로드                     |
| 사용 사례                      | 레거시 앱, 모놀리스 스타일 서비스                  |
| 충돌 처리 방식                 | 앱 전체 영향 — 전체 프로세스가 종료되며 데몬이 재시작함 |

### 모듈 워커 모드(신규 앱 기본값) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})`에 선언된 `IProcessEntry`당 하나의 자식 프로세스가 생성됩니다. 각 자식 프로세스는 해당 프로세스의 모듈 파일**만** 임포트하고 `Application.create(module)`을 직접 실행합니다.

| 특성                           | 동작                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| 포크 수                        | N개 — `IProcessEntry`당 1개 (× `instances`)                     |
| 메모리                         | 프로세스별 최소 사용 — 해당 모듈이 사용하는 것만 로드           |
| 부팅 시간                      | 프로세스당 더 짧음 — 전체 합계는 비슷할 수 있으나 병렬화 가능   |
| 사용 사례                      | 최신 멀티 프로세스 앱, 워커 풀, 격리 요구 사항                  |
| 충돌 처리 방식                 | 프로세스별 격리 — 데몬이 실패한 프로세스만 재시작함             |

모듈 워커 모드를 사용하려면 `IEcosystemAppEntry`에 `bootstrap`(`processes: [...]`를 포함한 `defineSystem`)을 설정하고, 클래식 단일 프로세스 모드를 사용하려면 `script`를 설정하세요.

## 앱 핸들 {#app-handle}

`AppHandle`은 오케스트레이터 내부에 유지되는 앱별 슈퍼바이저 레코드입니다. 다음 정보를 담고 있습니다:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

앱당 하나의 `AppHandle`이 존재합니다. 핸들은 재시작 후에도 유지되며, 재실행할 때마다 `childProcess` / `supervisor` 참조가 교체됩니다.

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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

준비 완료(ready) 핸드셰이크는 필수입니다. 최소 하나 이상의 자식 프로세스가 준비 완료를 보고하기 전까지 데몬은 앱을 "실행 중(running)" 상태로 간주하지 않습니다.

## 부트스트랩 로더 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap`에 명시적으로 선언된 `bootstrapPath`를 로드합니다. 프로덕션 환경에서 `bootstrapPath`가 `/src/<rel>.ts`를 가리키고 이에 대응하는 `/dist/<rel>.js` 빌드 산출물이 존재하면, `bootstrap-loader.ts`는 컴파일된 해당 파일로 자동 매핑합니다(`toCompiledPath()`). 선언되지 않은 `<cwd>/dist/bootstrap.js` 또는 `<cwd>/src/bootstrap.ts` 파일은 자동으로 탐색하지 않습니다.

해석된 파일이 TypeScript인 경우 내장 TS 컴파일러를 통해 처리하며, 이미 컴파일된 JS인 경우 직접 `import`합니다.

## TS 컴파일러 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

선언 리더는 워커를 시작하기 전에 일반 Node가 최신 토폴로지를 검사할 수 있도록 esbuild를 사용해 TypeScript 부트스트랩 정의를 컴파일합니다. 선언 읽기, 워커 빌드, 감시 기반 재빌드는 모두 `runtime-package-resolution.ts`를 공유합니다:

- TypeScript 워크스페이스 의존성은 상대 경로 임포트, 데코레이터, 생성자 매개변수 속성과 함께 컴파일됩니다. ESM 전용 패키지 내보내기(exports)도 정상 동작합니다.
- 컴파일된 SDK 및 레지스트리 패키지는 외부(external)로 유지되어 설치된 모듈과 DI 식별성을 보존합니다. 각 임포트는 라이브러리의 프라이빗 의존성 버전을 포함해 원래 패키지에서 선택된 의존성을 그대로 유지합니다.
- 외부 경로는 **물리적 출력 디렉터리**를 기준으로 합니다. 등록된 프로젝트는 디렉터리 심볼릭 링크일 수 있으며, Node는 출력을 임포트할 때 해당 심볼릭 링크를 해석합니다. 논리적 경로 깊이를 사용하면 잘못된 의존성 경로가 생성됩니다. 또한 ESM 경로는 URL 인코딩을 통해 공백, `#`, `%` 문자를 보존합니다.

개발 스택을 검증할 때는 물리적 체크아웃 경로뿐만 아니라 심볼릭 링크를 포함한 등록된 경로를 통해서도 검증해야 합니다. 초기 실행, 감시 재빌드를 트리거하는 공유 라이브러리 수정, 그리고 감시를 비활성화한 후의 새로운 수동 재시작을 확인하세요. 이를 통해 상주 오너가 사용하는 것과 동일한 컴파일 정책을 점검할 수 있습니다.

| 동작                               | 시점                                          |
| ---------------------------------- | --------------------------------------------- |
| 새로 컴파일                        | 매 `compileBootstrap` 호출마다 수행(실행 간 mtime 캐시나 재사용 없음) |
| 컴파일 오류                        | 예외를 발생시켜 호출자에게 전달함             |
| 소스맵                             | `onInputs`가 제공된 경우 외부 소스맵(`sourcemap: 'external'`), 그렇지 않으면 `false` |
| 출력 위치                          | 소스 옆에 전용 `0o600` 숨김 파일 `.${name}.<uuid>.omnitron-compiled.mjs`(gitignore 대상)로 생성되며, 해제 또는 프로세스 종료 시 삭제됨 — 전역 캐시 디렉터리 없음 |

## 의존성 해석기 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

각 프로세스의 `topology` 선언(`expose` / `access`)이 나타내는 토폴로지 그래프를 읽습니다. **제공자(provider)**가 **소비자(consumer)**보다 먼저 시작되도록 시작 순서를 계산합니다:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }`를 선언한 프로세스는 `SomeService`에 `topology: { expose: true }`를 선언한 프로세스가 준비될 때까지 대기합니다. 순환 의존성은 부팅 시점에 감지되어 설정 오류로 보고됩니다.

## 서비스 라우터 — `service-router.ts` {#service-router--service-routerts}

오케스트레이터와 개별 앱 프로세스 간의 RPC 호출을 라우팅합니다. 데몬의 `exec({name, service, method, args})` 요청이 도착하면 라우터는 다음을 수행합니다:

1. 앱 이름으로 `AppHandle`을 조회합니다.
2. (탐색된 서비스 맵을 통해) 앱 내에서 요청된 서비스를 호스팅하는 프로세스를 찾습니다.
3. 해당 프로세스의 Netron 트랜스포트를 통해 호출을 프록시합니다.
4. 결과를 반환합니다.

풀 모드(`instances > 1`)의 경우, 라우터는 PM 풀의 `execute()`를 통해 요청을 전달하며, 이는 P2C(power-of-two-choices) 정책을 사용해 인스턴스 전반에 부하를 분산합니다.

## 파일 감시자 — `file-watcher.ts` {#file-watcher--file-watcherts}

개발 모드에서(또는 앱의 `watch`가 활성화된 경우) 오케스트레이터는 chokidar가 아닌 Node 네이티브 `fs.watch({ recursive: true })` 기반의 앱별 `FileWatcher`를 실행합니다. 파일이 변경되면 다음과 같이 동작합니다:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

동작 규칙:

- **부트스트랩 모드 앱은 `fs.watch`를 완전히 건너뜁니다.** 해당 앱의 임포트 그래프는 번들에 기여하는 파일을 정확히 알고 있는 `BuildService`(esbuild `context.watch`)가 정밀하게 감시합니다. 그 위에 동일한 트리에 대해 `fs.watch`까지 실행하면 중복되고 시차가 있는 재시작 트리거가 발생했습니다(개발 모드 재시작 폭주의 주된 원인).
- **클래식 / 비부트스트랩 앱**에는 `fs.watch` 감시자가 연결되며, 변경이 감지되면 디바운스 후 `restartApp`을 호출합니다.
- 감시 대상 디렉터리가 없으면 warn이 아니라 **error** 수준으로 로그를 남깁니다(그렇지 않으면 핫 리로드가 조용히 깨지기 때문입니다).
- **중지 전 컴파일 및 감시 인시던트:** 실행 오너는 서비스 중인 세대(generation)를 중지하기 전에 모든 프로세스 번들을 준비합니다(또는 클래식 TypeScript를 컴파일하거나 클래식 JavaScript에 대해 Node 구문 검사를 실행합니다). 빌드에 실패하면 서비스 중인 PID와 감시 등록을 그대로 유지하고, 구조화된 `SourceWatchReading`(`omnitron watch status`와 Console에 노출되는 `build.state`, `attempt`, `accepted` 및 정제된 `issue`)을 기록하며, 자식 프로세스 종료 시 소유한 임시 컴파일 진입점을 제거합니다.

기본 디바운스 시간은 **300 ms**이며 앱별 `watch` 설정으로 재정의할 수 있습니다. 에디터 저장 시 여러 이벤트가 동시에 발생하는 경우가 많으므로 감시자는 한 윈도우 내의 연속 이벤트를 단일 재시작으로 병합합니다.

## 클래식 런처 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

분리된(detached) 프로세스 그룹에서 `entry.script`를 직접 포크하고(`.ts`는 esbuild로 컴파일하며 실패 시 `tsx` 폴백 사용) 준비 완료를 기다립니다. 다음을 관리합니다:

- 로그 수집을 위한 stdio 파이핑.
- 시그널 전달(`SIGTERM` → 자식 프로세스).
- 종료 코드 관찰을 통한 충돌 감지 및 자식 프로세스 종료 시 소유한 임시 컴파일 진입점 정리(파일 감시자는 이를 무시하며, 클래식 모드 충돌 후 재시작 쿨다운 백오프 타이머는 `OrchestratorService.coolDownTimers`가 관리합니다).

## 모듈 워커 진입점 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 워커 런타임이 모듈 기반 토폴로지 항목마다(`IProcessEntry`당 하나씩) 인스턴스화하는 범용 `@Process` 호환 클래스입니다. 오케스트레이터는 이 파일을 직접 포크하지 않고 PM `ProcessSupervisor`를 통해 연결합니다. 각 워커는 다음 단계를 수행합니다:

1. `init(bootstrapPath, processName)`을 통해 `bootstrapPath`와 `processName`을 전달받습니다.
2. 부트스트랩 정의를 로드하여 일치하는 `IProcessEntry`를 찾습니다.
3. 프로세스의 `module` 파일을 임포트합니다.
4. 모듈의 메타데이터에서 `@Service` 데코레이터가 적용된 프로바이더를 탐색합니다.
5. 해당 항목의 모듈로 Titan `Application`을 생성합니다.
6. 생명주기를 실행합니다(`onInit` → `onStart`; `activation: 'after-ready'`가 선언된 경우 `hooks.prepare(app, signal)`이 `PreparedOperation`을 반환하며, 오너는 `claim` 호출 전과 `activate` 호출 전에 모든 워커와 프로브를 검증하고, 프로바이더 폐기 전에 준비된 작업을 드레인합니다).
7. Netron RPC를 통해 서비스의 메서드를 노출하고 준비 완료를 보고합니다.

핵심 불변 조건: 자식 프로세스는 전체 부트스트랩이 아니라 `IProcessEntry.module`에 선언된 **단일 모듈 파일**만 임포트합니다. 따라서 10개의 프로세스로 구성된 앱은 서로 겹치지 않는 10개의 코드 하위 집합을 로드합니다.

## 내부 서비스 그룹 관찰 {#internal-service-group-observation}

설치된 부트스트랩 애플리케이션이
[격리된 내부 서비스 그룹](./infrastructure.md#isolated-internal-service-groups)(`docker.network: { name, internal: true }`)에
의존하는 경우, 컨트롤러는 `managedServiceGroups`를 노드 할당에 전파하고 실행 오너는
워커를 스폰하기 전에 오너가 생성한 `internalServices`(`InternalServicePlan`)를
첨부합니다(프로젝트 입력에 직접 선언되면 거부됩니다):

- **고정(Pinning) 및 강제 중요도(Criticality):** 워커를 실행하기 전에 오너는
  각 내부 그룹의 컨테이너, 루트리스 볼륨, 프로브 명령 및 루프백 엔드포인트를
  고정하고, 해당 애플리케이션의 모든 감독 대상 프로세스를 `critical: true`로
  강제 설정합니다. 동일한 고정 상태는 `activation: 'after-ready'`의 `claim` 및
  `activate` 이전에도 다시 확인됩니다.
- **오너 범위 워커 IPC(`RUNTIME_CONTEXT.observeInternalGroup`):**
  검증된 설치 워커는 `InstalledRuntimeContext`(`@omnitron-dev/omnitron/runtime`)에서
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>`을 제공받으며,
  이는 예약된 부모-자식 IPC(`omnitron:observe-internal-services`, 워커당 단일 진행 중
  요청, 12초 타임아웃, 종료 시 중단, 소유 포크로 엄격히 범위 제한)를 통해 지원됩니다.
- **확인된 피어 준비 상태(`workersReady`):** `workersReady`는 요청하는 워커,
  모든 프로세스 풀의 모든 형제 워커, 그리고 검증된 실행 릴리스가 내부 그룹을 검사하기
  전과 후에 모두 온라인 상태로 확인된 경우에만 `true`가 되며, 이를 통해 워커는 전체
  세대가 활성화될 때까지 백그라운드 작업을 제어할 수 있습니다. 이 계약을 지원하는
  오너는 `execution.ownerCapabilities`에 `internalServiceObservation: 1`을 알립니다.

## Titan 식별성 및 설치된 애플리케이션 경로 {#titan-identity-and-installed-application-paths}

애플리케이션과 부트스트랩 어댑터는 동일한 물리적 Titan 설치 경로를 해석해야 합니다. 같은 버전이라도 복사본이 두 개이면 서로 다른 `Container` 클래스를 내보냅니다. 의존성 주입에서 식별성 불일치(identity mismatch)가 보고되면 시작 진단 정보에서 두 경로를 모두 확인하고 애플리케이션의 고정(frozen) 설치를 복원하세요.

결합형(coupled) 데몬과 상주형(resident) 데몬 모두 애플리케이션의 현재 의존성에서 어댑터를 해석합니다. 애플리케이션 세대당 새 리더가 한 번 실행되므로 단일 프로세스와 풀 워커가 선택된 어댑터를 공유합니다. 손상된 어댑터나 다른 Titan 설치가 있으면 실행되지 않습니다. Titan만 설치된 경우 애플리케이션은 동일한 Titan을 해석하는 오너 어댑터를 사용할 수 있습니다.

결합 모드에서는 프레임워크 패키지가 전혀 설치되거나 선언되지 않은 일반 부트스트랩도 허용합니다. 이 경우 데몬이 자체 어댑터를 제공합니다.

이 동작은 오너 기능 `applicationRuntimeResolution: 1`로 표시되며, `omnitron status --json`과 공유 데몬 상태 API의 `execution.ownerCapabilities`에 보고됩니다. 구형 오너는 애플리케이션 재시작 간에도 Node 패키지 해석 결과를 유지할 수 있습니다. 이 경우 동일한 절대 부트스트랩 경로 아래에서 `node_modules`를 교체하면 새 애플리케이션에 대해 이전 어댑터가 실행될 수 있습니다. 백엔드만 업데이트해서는 오너의 리졸버가 업데이트되지 않습니다. 일관된 이전 애플리케이션 SDK를 복원하거나, 애플리케이션 일시 중지 및 롤백을 포함한 검증된 오너 전환을 준비하세요.

개발 SDK 업데이트 시에는 영향을 받는 소스 워처와 애플리케이션만 일시 중지하고, 일반적인 고정 의존성 설치를 수행한 뒤, Omnitron을 통해 해당 애플리케이션을 재시작하여 진입점을 다시 빌드하세요. 다른 프로젝트의 워처 선택 상태는 유지하세요. 원래 선택 상태를 복원하기 전에 준비 상태를 확인하세요. 검증(qualification)은 하나의 상주 오너 아래에서 업그레이드와 롤백을 모두 테스트해야 합니다. 새 셸에서 임포트에 성공하더라도 캐시된 해석 이력까지 검증되는 것은 아닙니다.

설치된 애플리케이션의 경우 각 코드 리비전과 해당 의존성을 별도의 물리적 디렉터리에 보관하세요. 프로젝트의 등록 및 상태 경로는 유지하세요. 기존 오너를 통해 새 실행을 확인하고, 일반 애플리케이션 시작을 반복하며, 이전 설치로의 복귀를 테스트하세요. 예약된 작업(scheduled job)이 자체 인터프리터를 실행하는 경우 작업 명령을 별도로 확인하세요. 일반적인 로컬 개발 스택은 해당 작업 트리를 실행합니다.

## 프로세스 재니터 — `process-janitor.ts` {#process-janitor--process-janitorts}

다음을 회수하는 백그라운드 정리 작업입니다:

- **고아 프로세스(Orphans)** — `AppHandle`이 더 이상 존재하지 않는 자식 프로세스
  (예: 스폰 도중 데몬이 종료된 경우).
- **좀비 프로세스(Zombies)** — 종료되었지만 종료 상태가 아직 수거되지 않은
  자식 프로세스.

주기적으로 실행되며 정상적인 자식 프로세스를 종료할 만큼 과격하게 동작하지는
않습니다. 재니터가 존재하므로 데몬이 재시작되어도 고아 자식 PID가 누수되지 않습니다.

## 빌드 서비스 — `build-service.ts` {#build-service--build-servicets}

각 프로세스 진입점을 esbuild를 통해 앱의 `.omnitron-build/` 디렉터리로 사전 번들링하므로,
데몬은 실행할 때마다 소스를 다시 컴파일하는 대신 컴파일된 단일 `bootstrap.js`를 임포트합니다.
이는 런타임 번들링 경로이며, 부트스트랩 모드 핫 리로드에 사용되는 esbuild 임포트 그래프
워처도 구동합니다.

> `omnitron deploy build <app>`용 배포 **타르볼(tarball)**은
> 별도 경로를 따릅니다: `ArtifactBuilder`(`src/project/artifact-builder.ts`)를
> 거치며, 앱의 `pnpm build`를 실행하고 워크스페이스 의존성을 해석한 다음
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`를 기록합니다.
> CLI는 아티팩트 경로, 버전, 크기, 체크섬을 보고합니다.

## 리로드 동작 방식 {#reload-semantics}

`omnitron reload <app>`은 지원되는 경우 롤링 리로드를 트리거합니다:

- **모듈 워커 모드(module-worker mode)**: `ProcessSupervisor.restartChild()`가
  선언된 각 자식 프로세스를 순차적으로 재시작하며, **첫 번째 자식 실패, 식별성 변경
  또는 30초 헬스 타임아웃 발생 시** 후속 자식으로 계속 진행하지 않고 **중단**합니다.
  다중 인스턴스 풀(`instances > 1`)은 교체 워커를 준비시키면서 기존 워커를 드레인하며,
  단일 인스턴스 자식은 짧은 간격을 두고 중지 후 재시작합니다.
- **클래식 모드(classic mode)**(또는 감독자가 없는 모든 앱): `restartApp(name)`으로
  직접 폴백합니다(중지 후 시작 — 나란히 포크하지 않음).

(`omnitron reload`에서 `<app>`을 생략하면 `restartAll()`이 호출됩니다.)

## 워치 제어 (운영자 API) {#watch-control-operator-api}

`OmnitronDaemon` 서비스는 다음을 노출합니다:

| 메서드 | 동작 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 나열된 앱(생략 시 전체) 감시 시작 → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | 모든 파일 워처 중지 |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` — 각 항목은 `{ name, directory, generation, definitionRevision }`을 포함합니다 |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 영수증(receipt)과 함께 앱별 소스 감시 검사, 일시 중지 또는 재개 |

CLI는 `omnitron up`의 `--no-watch` 플래그를 통해 이를 암묵적으로 노출하며,
런타임에 재시작 없이 전환할 수 있습니다.

## 앱별 관측 가능성 {#per-app-observability}

실행된 각 앱은 다음을 보고합니다:

- **stdio 로그** → 데몬의 로그 수집기(log-collector) 서비스가 수집합니다.
- **프로세스 메트릭**은 데몬이 샘플링합니다. 워커 샘플은 인증된 복제 아웃박스를 통해 컨트롤러에 전달됩니다.
- **헬스 프로브** → 데몬의 헬스 스케줄러가 가져갑니다.
- **준비 완료 / 종료(Ready / shutdown)** → 포크 채널상의 IPC 핸드셰이크.

오케스트레이터가 모든 포크를 계측하므로 이러한 시그널은 자동으로
처리됩니다. 앱은 `titan-health` / `titan-metrics` 모듈을 로드하는 것 외에
별도로 연결할 필요가 없습니다.

## 장애 복구 {#failure-recovery}

| 증상 | 오케스트레이터 응답 |
| ---------------------------------- | -------------------------------------------------------------- |
| 자식 프로세스가 0이 아닌 코드로 종료됨 | 재시작 정책 적용; 백오프; `restarts++` 영속화 |
| 자식 프로세스가 준비 핸드셰이크에서 타임아웃됨 | 시작 실패로 처리; 백오프; `maxRestarts`까지 재시도 |
| 컨테이너 식별성 불일치 | 오류 표시; 앱을 `crashed`로 표시; 자동 재시도 안 함 |
| TS 컴파일 오류 | 오류 표시; 개발 모드인 경우 워처가 다음 저장 시 재시도 |
| 부트스트랩 모듈을 찾을 수 없음 | `crashed`로 표시; 로더에서 발생한 오류 표시 |
| 재니터가 고아 프로세스 발견 | 고아 프로세스에 `SIGKILL` 전송; 로그 기록 |

## 안티패턴 {#anti-patterns}

- **클래식 모드에서 많은 `@Module`을 포함한 거대한 단일 부트스트랩 사용.**
  모든 것을 하나의 프로세스에 로드합니다. 관심사당 하나의 프로세스를 두는
  모듈 워커 모드를 권장합니다.
- **크래시된 앱을 제거하기 위해 데몬 상태 DB를 직접 수정.** 영향을 받은
  애플리케이션을 처리하려면 `omnitron stop project/stack/app`을 사용하세요.
- **프로덕션 환경에서 파일 워처 활성화.** CPU를 낭비하고 설정 푸시 시
  프로덕션이 의도치 않게 핫 리로드될 위험이 있습니다. 프로덕션 에코시스템에서는
  스택이나 앱 항목에 `watch: false`를 설정하거나(`omnitron up --no-watch` /
  `OMNITRON_NO_WATCH=1`로 데몬 시작) 해야 합니다.
- **순환 토폴로지 선언.** 의존성 리졸버가 순환을 감지하여 시작을 거부합니다.
  순환을 끊도록 리팩터링하세요(보통 양쪽이 임포트하는 공유 인터페이스 모듈을
  도입합니다).
- **하나의 앱에서 클래식 모드와 워커 모드 혼용.** 하나만 선택하세요.
  오케스트레이터는 두 모드를 나란히 실행할 수 있지만 앱 간에만 가능하며,
  하나의 앱 내부에서는 모드가 전역으로 적용됩니다.

## 중지 확인 응답 {#stop-acknowledgements}

애플리케이션은 감독자, 클래식 프로세스 그룹 및 토폴로지 풀이 모두 종료를 확인한 후에만
`stopped`로 표시됩니다. 실패한 풀은 복구를 위해 핸들을 유지합니다. 클래식 런처는
Titan의 프로세스 종료 헬퍼를 사용하며, 전송된 시그널이나 만료된 대기는 성공적인
중지로 처리될 수 없습니다.

인프라 해체는 실패한 컨테이너를 보고하며 제거가 성공할 때까지 스택 소유권과 포트
예약을 유지합니다. Xec Docker 어댑터는 이름을 불변 컨테이너 ID로 해석하고 제거 후
부재를 확인합니다. 교체된 이름, 사용할 수 없는 데몬 또는 거부된 요청은 명시적
실패로 처리됩니다.

Xec Docker 어댑터는 요청된 중지 유예 기간을 유지하고 전송 확인 응답을 위한 시간을
확보합니다. 기한이 만료되면 결과는 알 수 없는 상태가 됩니다. 재시도하거나
에스컬레이션하기 전에 원래 ID로 컨테이너를 검사하세요.

RPC 서비스 철회도 확인 응답의 일부입니다. 철회에 실패하면 프로세스 종료가 계속
실행되는 동안 재시도를 위해 라우터를 유지합니다. 파기된 풀은 지연된 백그라운드 스폰을
거부하며, 파기는 최종 상태입니다.

오너는 프로젝트/스택당 FULL 내구성의 SQLite 펜스(fence)를 저장합니다. 이는 중지를
정확한 핸들 세대와 작업 식별자에 바인딩합니다. 자동 재개는 의도적인 중지를 해제할 수
없습니다. 컨트롤러/노드 영수증, 롤아웃 사전 요구 사항 및 남은 할당 제한에 대해서는
[확인된 스택 중지](./projects.md#confirmed-stack-stops)를 참조하세요.

## 함께 보기 {#see-also}

- [데몬](./daemon.md) — 오케스트레이터를 호출하는 주체
- [아키텍처](./architecture.md) — 오케스트레이터가 위치하는 영역
- [titan-pm](../titan/modules/pm.mdx) — 오케스트레이터가 기반으로 하는 프로세스 매니저
- [서비스 레퍼런스](./services-reference.md) — `OmnitronDaemon.exec`가 서비스
  라우터를 통해 라우팅하는 방식
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
