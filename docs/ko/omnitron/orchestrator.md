---
sidebar_position: 5
id: "ko/omnitron/orchestrator"
slug: "/ko/docs/omnitron/orchestrator"
title: "오케스트레이터"
description: "앱별 실행 파이프라인 — 부트스트랩, 포크, 감시, 핸드오프."
locale: "ko"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# 오케스트레이터 {#orchestrator}

오케스트레이터는 데몬의 앱별 실행 파이프라인입니다. 데몬이 앱을 **언제** 시작할지 결정하면, 오케스트레이터는 **어떻게** 실행할지를 처리합니다 — 부트스트랩 위치 찾기, 필요시 TypeScript 컴파일, 의존성 해결, 적절한 자식 프로세스 포크, DI 연결, 개발 환경에서 파일 감시자 연결, 크래시 감시, 그리고 깔끔한 종료까지 담당합니다.

`src/orchestrator/` 기준으로 검증되었습니다:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 최상위 서비스
- `app-handle.ts` — 앱별 슈퍼바이저 상태
- `bootstrap-loader.ts` — bootstrap.{js,ts} 탐색 및 로드
- `bootstrap-process.ts` — 앱별 부트스트랩 진입점(클래식)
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

오케스트레이터는 두 가지 서로 다른 앱 실행 형태를 지원합니다. 모드는 `IEcosystemAppEntry` 선언에 따라 엄격하게 선택됩니다. `bootstrap`을 설정한 엔트리는 **부트스트랩(모듈 워커) 모드**로 실행되며, `script`를 설정한 엔트리는 **클래식 모드**로 실행됩니다.

### 클래식 모드 {#classic-mode}

단일 자식 프로세스가 분리된(detached) 프로세스 그룹에서 엔트리의 `script` 파일을 직접 실행합니다. 이 진입점은 모든 `Application`, 모든 `@Module`, 그리고 내부 하위 프로세스 관리를 직접 생성할 책임을 집니다.

| 특성                           | 동작                                               |
| ------------------------------ | -------------------------------------------------- |
| 포크 수                        | 앱당 1개                                           |
| 메모리                         | 모든 Titan 모듈이 단일 프로세스에 위치             |
| 부팅 시간                      | 더 길어짐 — 모든 요소를 로드                       |
| 사용 사례                      | 레거시 앱, 모놀리스 스타일 서비스                  |
| 크래시 동작                    | 앱 전체 영향; 전체 프로세스가 종료되면 데몬이 재시작 |

### 모듈 워커 모드(신규 앱의 기본값) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})`에 선언된 각 `IProcessEntry`당 하나의 자식 프로세스를 실행합니다. 각 자식 프로세스는 해당 프로세스의 모듈 파일**만** 임포트하고 `Application.create(module)`을 직접 실행합니다.

| 특성                           | 동작                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| 포크 수                        | N개 — 각 `IProcessEntry`당 1개 (× `instances`)                  |
| 메모리                         | 프로세스별 최소화 — 해당 모듈이 사용하는 항목만 로드            |
| 부팅 시간                      | 프로세스당 더 짧음; 전체 합산은 비슷할 수 있으나 병렬화 가능    |
| 사용 사례                      | 최신 멀티 프로세스 앱, 워커 풀, 격리 요구 사항                  |
| 크래시 동작                    | 프로세스별 격리; 데몬이 실패한 프로세스만 재시작                |

모듈 워커 모드(`processes: [...]`를 포함한 `defineSystem`)를 사용하려면 `IEcosystemAppEntry`에 `bootstrap`을 설정하고, 클래식 단일 프로세스 모드를 사용하려면 `script`를 설정하세요.

## 앱 핸들 {#app-handle}

`AppHandle`은 오케스트레이터 내부에 유지되는 앱별 슈퍼바이저 레코드입니다. 다음 정보를 포함합니다:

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

앱당 하나의 `AppHandle`이 존재합니다. 이 핸들은 재시작 시에도 유지되며, `childProcess` / `supervisor` 참조는 재실행될 때마다 교체됩니다.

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

준비 핸드셰이크는 필수입니다 — 최소한 하나의 자식 프로세스가 준비 완료를 보고하기 전까지 데몬은 앱을 "실행 중(running)"으로 간주하지 않습니다.

## 부트스트랩 로더 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap`에 명시적으로 선언된 `bootstrapPath`를 로드합니다. 프로덕션 환경에서 `bootstrapPath`가 `/src/<rel>.ts`를 가리키고 일치하는 `/dist/<rel>.js` 빌드 출력이 존재하면, `bootstrap-loader.ts`가 자동으로 해당 컴파일된 파일로 매핑합니다(`toCompiledPath()`). 선언되지 않은 `<cwd>/dist/bootstrap.js`나 `<cwd>/src/bootstrap.ts` 파일을 자동으로 탐색하지는 않습니다.

해석된 파일이 TypeScript인 경우 내장된 TS 컴파일러를 통해 라우팅됩니다. 이미 컴파일된 JS인 경우에는 직접 `import`합니다.

## TS 컴파일러 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

선언 리더(declaration reader)는 일반 Node가 워커를 시작하기 전에 최신 토폴로지를 검사할 수 있도록 esbuild로 TypeScript 부트스트랩 정의를 컴파일합니다. 선언 읽기, 워커 빌드, 감시 기반 재빌드는 `runtime-package-resolution.ts`를 공유합니다:

- TypeScript 워크스페이스 의존성은 상대 임포트, 데코레이터, 생성자 파라미터 프로퍼티와 함께 컴파일됩니다. ESM 전용 패키지 내보내기(exports)도 동작합니다.
- 컴파일된 SDK 및 레지스트리 패키지는 외부(external)로 유지되어 설치된 모듈 및 DI 식별자를 보존합니다. 각 임포트는 라이브러리의 비공개 의존성 버전을 포함하여 원래 패키지에서 선택된 의존성을 그대로 유지합니다.
- 외부 경로는 **물리적 출력 디렉터리**를 기준으로 합니다. 등록된 프로젝트는 디렉터리 심볼릭 링크일 수 있으며, Node는 출력을 임포트할 때 해당 심볼릭 링크를 해석합니다. 논리적(lexical) 깊이를 사용하면 잘못된 의존성 경로가 생성됩니다. 또한 ESM 경로는 URL 인코딩을 통해 공백, `#`, `%` 문자를 보존합니다.

물리적 체크아웃 경로뿐만 아니라 심볼릭 링크를 포함한 등록된 경로를 통해 개발 스택을 검증하세요. 초기 실행, 감시 기반 재빌드를 트리거하는 공유 라이브러리 수정, 그리고 감시를 비활성화한 후의 새로운 수동 재시작을 확인하세요. 이를 통해 상주 오너(resident owner)가 사용하는 것과 동일한 컴파일 정책을 점검할 수 있습니다.

| 동작                               | 시점 / 방식                                   |
| ---------------------------------- | --------------------------------------------- |
| 새로 컴파일                        | 모든 `compileBootstrap` 호출 시 (실행 간 mtime 캐시나 재사용 없음) |
| 컴파일 오류                        | 예외를 발생시킴 — 호출자에게 전달             |
| 소스 맵                            | `onInputs`가 제공되면 외부 파일(`sourcemap: 'external'`), 그렇지 않으면 `false` |
| 출력 위치                          | 소스 옆에 전용 `0o600` 도트파일 `.${name}.<uuid>.omnitron-compiled.mjs`(gitignore 대상)로 생성되며, 해제 / 프로세스 종료 시 unlink됨 — 전역 캐시 디렉터리 없음 |

## 의존성 해결기 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

각 프로세스의 `topology` 선언(`expose` / `access`)에 내포된 토폴로지 그래프를 읽습니다. **제공자(provider)**가 **소비자(consumer)**보다 먼저 시작되도록 시작 순서를 계산합니다:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }`를 선언한 프로세스는 `SomeService`에 대해 `topology: { expose: true }`를 선언한 프로세스가 준비될 때까지 대기합니다. 순환 참조(cycle)가 감지되면 부팅 시 설정 오류로 보고됩니다.

## 서비스 라우터 — `service-router.ts` {#service-router--service-routerts}

오케스트레이터와 개별 앱 프로세스 간의 RPC 호출을 라우팅합니다. 데몬의 `exec({name, service, method, args})` 요청이 도착하면 라우터는 다음을 수행합니다:

1. 앱 이름으로 `AppHandle`을 조회합니다.
2. 탐색된 서비스 맵을 통해 해당 앱 내에서 요청된 서비스를 호스팅하는 프로세스를 찾습니다.
3. 해당 프로세스의 Netron 트랜스포트를 통해 호출을 프록시합니다.
4. 결과를 반환합니다.

풀 모드(`instances > 1`)의 경우, 라우터는 PM 풀의 `execute()`를 통해 디스패치하며, 이는 P2C(power-of-two-choices) 정책을 사용하여 인스턴스 간 부하를 분산합니다.

## 파일 감시자 — `file-watcher.ts` {#file-watcher--file-watcherts}

개발 모드(또는 앱의 `watch`가 활성화된 경우)에서 오케스트레이터는 (chokidar가 아닌) Node의 네이티브 `fs.watch({ recursive: true })` 기반의 앱별 `FileWatcher`를 실행합니다. 파일이 변경되면:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

휴리스틱:

- **부트스트랩 모드 앱은 `fs.watch`를 완전히 건너뜁니다.** 해당 앱들의 임포트 그래프는 번들에 어떤 파일이 기여하는지 정확히 알고 있는 `BuildService`(esbuild `context.watch`)가 정밀하게 감시합니다 — 그 위에 동일한 트리에 대해 `fs.watch`를 함께 실행하면 중복되고 시차가 있는 재시작 트리거가 발생합니다(개발 모드 재시작 폭주의 주요 원인).
- **클래식 / 비-부트스트랩 앱**은 `fs.watch` 감시자를 사용하며, 변경 시 디바운스 후 `restartApp`을 호출합니다.
- 감시 디렉터리가 누락된 경우 warn이 아닌 **error** 수준으로 로깅됩니다(그렇지 않으면 핫 리로드가 조용히 실패하게 됩니다).
- **중지 전 컴파일 및 감시 인시던트:** 실행 오너는 서비스 중인 세대(serving generation)를 중지하기 전에 모든 프로세스 번들을 준비합니다(또는 클래식 TypeScript를 컴파일하거나 클래식 JavaScript에 대해 Node 구문 검사를 실행합니다). 빌드가 실패하면 서비스 중인 PID와 감시 등록은 그대로 유지하고, 구조화된 `SourceWatchReading`(`build.state`, `attempt`, `accepted`, 그리고 `omnitron watch status`와 Console에 표시되는 정제된 `issue`)을 기록하며, 자식 프로세스 종료 시 소유한 임시 컴파일 진입점을 제거합니다.

기본 디바운스는 **300 ms**이며 앱별 `watch` 설정으로 재정의할 수 있습니다. 에디터 저장 시 여러 이벤트가 발생하는 경우가 많으므로 감시자는 한 윈도우 내의 연쇄 이벤트를 단일 재시작으로 병합합니다.

## 클래식 런처 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

분리된 프로세스 그룹에서 `entry.script`를 직접 포크하고(`tsx` 폴백과 함께 esbuild로 `.ts` 컴파일) 준비 완료를 대기합니다. 다음을 관리합니다:

- 로그 수집을 위한 stdio 파이핑.
- 시그널 전달(`SIGTERM` → 자식 프로세스).
- 종료 코드 관찰을 통한 크래시 감지 및 자식 프로세스 종료 시 소유한 임시 컴파일 진입점 정리(파일 감시자는 이를 무시하며, 클래식 크래시 재시작 쿨다운 백오프 타이머는 `OrchestratorService.coolDownTimers`가 관리합니다).

## 모듈 워커 진입점 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 워커 런타임이 각 모듈 기반 토폴로지 엔트리(`IProcessEntry`당 하나)마다 인스턴스화하는 범용 `@Process` 호환 클래스입니다. 오케스트레이터는 이 파일을 직접 포크하는 대신 PM `ProcessSupervisor`를 통해 연결합니다. 각 워커는 다음을 수행합니다:

1. `init(bootstrapPath, processName)`를 통해 자신의 `bootstrapPath`와 `processName`을 수신합니다.
2. 부트스트랩 정의를 로드하여 일치하는 `IProcessEntry`를 찾습니다.
3. 프로세스의 `module` 파일을 임포트합니다.
4. 모듈 메타데이터에서 `@Service` 데코레이터가 붙은 프로바이더를 탐색합니다.
5. 엔트리의 모듈로 Titan `Application`을 생성합니다.
6. 라이프사이클을 실행합니다(`onInit` → `onStart`; `activation: 'after-ready'`가 선언된 경우 `hooks.prepare(app, signal)`이 `PreparedOperation`을 반환하며, 오너는 `claim`을 호출하기 전과 `activate`를 호출하기 전에 모든 워커와 프로브를 검증하고, 프로바이더 폐기 전에 준비된 작업을 드레인합니다).
7. Netron RPC를 통해 서비스의 메서드를 노출하고 준비 완료를 보고합니다.

핵심 불변 조건: 자식 프로세스는 전체 부트스트랩이 아니라 `IProcessEntry.module`에 선언된 **단일 모듈 파일**만 임포트합니다 — 따라서 10개의 프로세스를 가진 앱은 서로 겹치지 않는 10개의 코드 하위 집합을 로드합니다.

## Titan 동일성과 설치된 애플리케이션 경로 {#titan-identity-and-installed-application-paths}

애플리케이션과 해당 부트스트랩 어댑터는 물리적으로 동일한 Titan 설치 경로를 해석해야 합니다. 같은 버전이라도 복사본이 두 개 존재하면 서로 다른 `Container` 클래스를 내보냅니다. 의존성 주입에서 동일성 불일치(identity mismatch)가 보고되면 시작 진단 정보에서 두 경로를 모두 확인하고 애플리케이션의 고정(frozen) 설치 상태를 복원하세요.

결합(coupled) 데몬과 상주(resident) 데몬 모두 애플리케이션의 현재 의존성에서 어댑터를 해석합니다. 새로운 리더(reader)는 애플리케이션 세대(generation)당 한 번씩 실행되므로, 단일 프로세스와 풀 워커가 선택된 어댑터를 공유합니다. 손상된 어댑터이거나 서로 다른 Titan 설치가 발견되면 시작이 차단됩니다. Titan만 설치된 경우 애플리케이션은 동일한 Titan을 해석하는 오너(owner) 어댑터를 사용할 수 있습니다.

결합 모드는 프레임워크 패키지가 전혀 설치되거나 선언되지 않은 일반 부트스트랩도 허용합니다. 이 경우 데몬이 자체 어댑터를 제공합니다.

이 동작은 오너 기능 `applicationRuntimeResolution: 1`로 노출되며, `omnitron status --json` 및 공유 데몬 상태 API의 `execution.ownerCapabilities`에 보고됩니다. 이전 버전의 오너는 애플리케이션 재시작 간에도 Node 패키지 해석 결과를 유지할 수 있습니다. 이 경우 동일한 절대 부트스트랩 경로 아래에서 `node_modules`를 교체하면 새 애플리케이션에 대해 이전 어댑터가 실행될 수 있습니다. 백엔드만 업데이트해서는 오너의 리졸버(resolver)가 업데이트되지 않습니다. 일관성이 유지된 이전 애플리케이션 SDK를 복원하거나, 애플리케이션 일시 중지 및 롤백을 포함한 검증된 오너 전환을 준비하세요.

개발용 SDK를 업데이트할 때는 영향을 받는 소스 워처와 애플리케이션만 일시 중지한 뒤, 일반적인 고정(frozen) 의존성 설치를 수행하고, Omnitron을 통해 해당 애플리케이션을 재시작하여 진입점을 다시 빌드하세요. 다른 프로젝트의 워처 선택 상태는 그대로 유지해야 합니다. 원래 선택 상태를 복원하기 전에 준비(readiness) 상태를 확인하세요. 검증 과정에서는 반드시 하나의 상주 오너 아래에서 업그레이드와 롤백을 모두 테스트해야 합니다. 새 셸에서 임포트에 성공하더라도 오너가 캐시한 해석 이력까지는 검증되지 않기 때문입니다.

설치된 애플리케이션의 경우 각 코드 리비전과 그 의존성을 서로 다른 물리적 디렉터리에 보관하세요. 프로젝트의 등록 경로와 상태 경로는 유지합니다. 기존 오너를 통해 새 실행을 검증하고, 일반 애플리케이션 시작을 반복 수행하며, 이전 설치로의 복귀도 테스트하세요. 예약된 작업이 자체 인터프리터를 실행하는 경우 작업 명령을 별도로 확인해야 합니다. 일반적인 로컬 개발 스택은 워킹 트리를 그대로 실행합니다.

## 프로세스 재니터 — `process-janitor.ts` {#process-janitor--process-janitorts}

다음을 회수(reap)하는 백그라운드 정리 작업입니다:

- **고아 프로세스(Orphans)** — `AppHandle`이 더 이상 존재하지 않는 자식 프로세스(예: 스폰 도중 데몬이 강제 종료된 경우).
- **좀비 프로세스(Zombies)** — 종료되었지만 종료 상태가 아직 수거되지 않은 자식 프로세스.

주기적으로 실행되며, 정상적인 자식 프로세스까지 종료할 만큼 공격적으로 동작하지는 않습니다. 재니터가 존재하므로 데몬을 재시작해도 고아 자식 PID가 누수되어 남지 않습니다.

## 빌드 서비스 — `build-service.ts` {#build-service--build-servicets}

각 프로세스 진입점을 esbuild를 통해 앱의 `.omnitron-build/` 디렉터리로 사전 번들링하여, 데몬이 실행할 때마다 소스를 다시 컴파일하는 대신 컴파일된 단일 `bootstrap.js`를 임포트하도록 합니다. 이는 런타임 번들링 경로이며, 부트스트랩 모드 핫 리로드에 사용되는 esbuild 임포트 그래프 워처도 이 경로를 통해 구동됩니다.

> `omnitron deploy build <app>`의 배포용 **타르볼(tarball)**은 별도의 경로입니다. 이 명령은 `ArtifactBuilder`(`src/project/artifact-builder.ts`)를 통해 앱의 `pnpm build`를 실행하고 워크스페이스 의존성을 해석한 뒤 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`에 기록합니다. CLI는 아티팩트 경로, 버전, 크기 및 체크섬을 보고합니다.

## 리로드 동작 방식 {#reload-semantics}

`omnitron reload <app>`은 지원되는 환경에서 롤링 리로드(rolling reload)를 트리거합니다:

- **module-worker 모드**: `ProcessSupervisor.restartChild()`가 선언된 각 자식 프로세스를 순차적으로 재시작하며, 후속 자식으로 계속 진행하지 않고 **첫 번째 자식 실패, 동일성 변경 또는 30초 헬스 타임아웃이 발생하면 중단**합니다. 다중 인스턴스 풀(`instances > 1`)은 대체 워커를 준비하는 동안 기존 워커를 드레인(drain)하며, 단일 인스턴스 자식은 짧은 공백을 두고 중지 후 재시작합니다.
- **classic 모드**(또는 슈퍼바이저가 없는 모든 앱): `restartApp(name)`으로 직접 폴백합니다(병렬 포크 없이 중지 후 시작).

(`omnitron reload`에서 `<app>`을 생략하면 `restartAll()`을 호출합니다.)

## 워치 제어 (운영자 API) {#watch-control-operator-api}

`OmnitronDaemon` 서비스는 다음 메서드를 제공합니다:

| 메서드 | 동작 |
| ------ | ---- |
| `enableWatch({apps?})` | 지정된 앱(생략 시 전체 앱)의 감시 시작 → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | 모든 파일 워처 중지 |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }` 반환(각 항목은 `{ name, directory, generation, definitionRevision }` 포함) |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 영수증(receipt)과 함께 앱별 소스 감시 상태를 검사, 일시 중지 또는 재개 |

CLI는 `omnitron up`의 `--no-watch` 플래그를 통해 이를 암묵적으로 노출하며, 런타임 중에는 재시작 없이 전환할 수 있습니다.

## 앱별 관측 가능성 {#per-app-observability}

실행된 각 앱은 다음 신호를 보고합니다:

- **stdio 로그** → 데몬의 로그 수집기 서비스로 수집됩니다.
- **프로세스 메트릭** → 데몬이 샘플링합니다. 워커 샘플은 인증된 복제 아웃박스(replication outbox)를 통해 컨트롤러에 전달됩니다.
- **헬스 프로브** → 데몬의 헬스 스케줄러가 주기적으로 가져갑니다.
- **Ready / shutdown** → 포크 채널상의 IPC 핸드셰이크로 처리됩니다.

오케스트레이터가 모든 포크를 계측하므로 이러한 신호는 자동으로 수집됩니다. 앱에서는 `titan-health` / `titan-metrics` 모듈을 로드하는 것 외에 별도로 연결 작업을 할 필요가 없습니다.

## 장애 복구 {#failure-recovery}

| 증상 | 오케스트레이터 대응 |
| ---- | ------------------- |
| 자식이 0이 아닌 코드로 종료됨 | 재시작 정책 적용; 백오프 수행; `restarts++` 영속화 |
| 자식이 ready 핸드셰이크에서 타임아웃됨 | 시작 실패로 처리; 백오프 수행; 최대 `maxRestarts`까지 재시도 |
| 컨테이너 동일성 불일치 | 오류 표시; 앱을 `crashed`로 표시; 자동 재시도 안 함 |
| TS 컴파일 오류 | 오류 표시; dev 모드인 경우 다음 저장 시 워처가 재시도 |
| 부트스트랩 모듈을 찾을 수 없음 | `crashed`로 표시; 로더에서 발생한 오류 표시 |
| 재니터가 고아 프로세스를 발견함 | 고아 프로세스에 `SIGKILL` 전송; 로그 기록 |

## 안티패턴 {#anti-patterns}

- **classic 모드에서 수많은 `@Module`을 하나의 거대한 부트스트랩에 몰아넣는 구성.** 모든 것을 단일 프로세스에 로드하게 됩니다. 관심사당 하나의 프로세스를 두는 module-worker 모드를 권장합니다.
- **크래시된 앱을 제거하기 위해 데몬 상태 DB를 직접 조작하는 행위.** 문제가 발생한 애플리케이션을 처리할 때는 `omnitron stop project/stack/app`을 사용하세요.
- **프로덕션 환경에서의 파일 워처 사용.** CPU를 낭비하고 설정 푸시 시 프로덕션 환경이 의도치 않게 핫 리로드될 위험이 있습니다. 프로덕션 에코시스템에서는 스택 또는 앱 항목에 `watch: false`를 설정하거나 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`로 데몬을 시작해야 합니다.
- **순환 토폴로지 선언.** 의존성 리졸버가 순환 참조를 감지하면 시작을 거부합니다. 순환을 끊도록 리팩터링하세요(대부분 양쪽에서 임포트하는 공유 인터페이스 모듈을 도입해 해결합니다).
- **하나의 앱 안에서 classic 모드와 worker 모드를 혼용하는 구성.** 둘 중 하나만 선택하세요. 오케스트레이터는 두 모드를 나란히 실행할 수 있지만 이는 앱 단위로만 가능하며, 하나의 앱 내에서는 모드가 전역으로 적용됩니다.

## 중지 확인 응답 {#stop-acknowledgements}

애플리케이션은 슈퍼바이저, classic 프로세스 그룹 및 토폴로지 풀이 모두 종료를 확인한 후에만 `stopped`로 표시됩니다. 실패한 풀은 복구를 위해 핸들을 유지합니다. classic 런처는 Titan의 프로세스 종료 헬퍼를 사용하며, 시그널을 보냈거나 대기 시간이 만료되었다고 해서 성공적인 중지로 간주되지는 않습니다.

인프라 해체는 실패한 컨테이너를 보고하며, 제거가 성공할 때까지 스택 소유권과 포트 예약을 유지합니다. Xec Docker 어댑터는 이름을 불변 컨테이너 ID로 해석하고 제거 후 부재 여부를 검증합니다. 이름이 교체되었거나 데몬을 사용할 수 없거나 요청이 거부된 경우는 명시적 실패로 처리됩니다.

Xec Docker 어댑터는 요청된 중지 유예 기간을 준수하며 전송 확인 응답을 받을 시간을 확보합니다. 제한 시간이 만료되면 결과는 알 수 없는 상태가 됩니다. 재시도하거나 에스컬레이션하기 전에 원래 ID로 컨테이너 상태를 검사하세요.

RPC 서비스 철회 역시 확인 응답의 일부입니다. 철회에 실패하면 프로세스 종료가 계속 진행되는 동안 재시도를 위해 라우터를 유지합니다. 파기된(destroyed) 풀은 뒤늦은 백그라운드 스폰을 거부하며, 파기는 최종 상태입니다.

오너는 프로젝트/스택별로 FULL 내구성(FULL-durability) SQLite 펜스(fence)를 저장합니다. 이 펜스는 중지 작업을 정확한 핸들 세대(generation)와 작업 식별자에 바인딩합니다. 자동 재개(automatic resume)로는 의도적인 중지 상태를 해제할 수 없습니다. 컨트롤러/노드 영수증, 롤아웃 전제 조건 및 남은 할당 제한에 대해서는 [확정된 스택 중지](./projects.md#confirmed-stack-stops)를 참조하세요.

## 참고 문서 {#see-also}

- [데몬](./daemon.md) — 오케스트레이터를 호출하는 주체
- [아키텍처](./architecture.md) — 오케스트레이터가 위치하는 구조
- [titan-pm](../titan/modules/pm.mdx) — 오케스트레이터의 기반이 되는 프로세스 매니저
- [서비스 레퍼런스](./services-reference.md) — `OmnitronDaemon.exec`이 서비스 라우터를 통해 라우팅되는 방식
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
