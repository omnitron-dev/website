---
sidebar_position: 1
id: "ko/titan/application/bootstrap"
slug: "/ko/docs/titan/application/bootstrap"
title: "부트스트랩"
description: "Application.create와 start가 실제로 어떻게 실행되는지 설명합니다."
locale: "ko"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# 부트스트랩 {#bootstrap}

부트스트랩(Bootstrap)은 "클래스가 있다"와 "실행 중인 서비스가 있다" 사이를 잇는 다리입니다. 다음 순서대로 세 단계로 진행됩니다.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## 1단계 — `Application.create(...)` {#step-1--applicationcreate}

두 가지 오버로드가 있습니다:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

관련 헬퍼:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp`은 `Application.create`가 아닙니다.** 패키지 루트와 `@omnitron-dev/titan/application` 모두 생성자(`new Application(options)`)를 감싼 동일한 얇은 동기 래퍼 `createApp`을 내보냅니다. 이 함수는 메인 모듈이나 코어 모듈을 등록하지 않으며 자동 탐색(auto-discovery)도 실행하지 않습니다. 이러한 작업은 비동기 `Application.create` 팩토리 내부에서(또는 `start()` 도중 지연되어) 수행됩니다. 처음부터 전체 구성을 한 번에 연결하려면 `Application.create({ modules: [...] })`를 사용하세요.

`create` 내부에서 일어나는 일:

1. **애플리케이션 인스턴스** — `new Application(options)`가 컨테이너, 생명주기 상태 머신, 모듈 레지스트리, 종료 코디네이터를 포함한 인스턴스를 생성합니다.
2. **메인 모듈 등록** — 첫 번째 인수로 모듈 클래스를 전달한 경우 해당 모듈이 등록됩니다.
3. **코어 서비스** — `disableCoreModules: true`로 설정하지 않는 한 `ConfigModule`, `LoggerModule`, **그리고** 싱글톤 `Netron` 인스턴스(`NETRON_TOKEN`, `config.netron`에서 구성)가 등록됩니다.
4. **자동 탐색(Auto-discovery)** — `autoDiscovery: true` 또는 `scanPaths`가 설정된 경우 파일 시스템에서 모듈을 탐색합니다(기본값은 비활성화).
5. **추가 모듈** — 다음으로 `options.modules`에 있는 항목이 등록되고, `options.imports`에 있는 항목은 토큰 기준으로 가져옵니다.
6. **루트 수준 프로바이더** — `options.providers`가 설정된 경우 각 `[token, providerDef]` 튜플이 컨테이너에 직접 등록됩니다(`{ override: true }` 없이 등록되므로 기존 모듈 토큰과 충돌하면 `DuplicateRegistrationError`가 발생합니다).
7. **즉시 싱글톤 초기화(Eager singleton init)** — `container.eagerlyInitialize()`가 실행되어 즉시(eager) 싱글톤을 해석합니다(이 시점에 해당 싱글톤의 `@PostConstruct` / `onInit()` 훅이 바로 실행되며, 즉시 프로바이더의 `onInit()`에서 예외가 발생하면 `app.start()`에 도달하기 전에 `Application.create()` 자체가 거부됩니다).

`create`가 반환된 후에는 컨테이너 연결과 즉시 프로바이더 초기화가 완료되지만, 모듈의 `onStart` 훅은 아직 실행되지 않은 상태입니다. 이때 상태는 `Created`입니다.

## 2단계 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

순서대로 일어나는 일:

1. **상태 전이** — `Created → Starting`. 생명주기 상태 머신이 제어를 이어받습니다.
2. **`onInit` 단계(프로바이더)** — 즉시 싱글톤 프로바이더는 이미 `Application.create()`의 `eagerlyInitialize()` 도중 **의존성 순서**에 따라 빠른 실패(fail-fast) 방식으로 `onInit` / `@PostConstruct`를 실행했습니다. `start()`의 마지막에는 `container.initialize()`가 아직 초기화되지 않은 나머지 훅을 `Promise.all`을 통해 동시에 일괄 실행합니다(훅 오류는 포착하여 로깅만 하고 시작을 중단하지는 않습니다).
3. **`onStart` 단계(모듈 및 앱 훅)** — `onStart(app)`를 구현한 모든 등록된 `@Module` 클래스가 모듈 의존성 순서대로 실행되고, 이어서 `app.onStart()` 콜백이 실행됩니다. (Nexus DI는 개별 `@Injectable()` / `@Service()` 프로바이더의 `onStart()`를 호출하지 **않습니다** — [생명주기](./lifecycle.md)를 참조하세요.)
4. **상태 전이** — `Starting → Started`.

`start`가 완료되면 프로바이더는 `onInit`을, 모듈은 `onStart`를 모두 실행한 상태가 됩니다. 이제 애플리케이션이 **실행(live)** 상태입니다.

> **구현 참고.** 빠른 실패(fail-fast)와 의존성 순서를 따르는 프로바이더의 `onInit` / `@PostConstruct`는 `Application.create()`의 `eagerlyInitialize()` 동안 실행되는 반면, `start()` 마지막에 수행되는 `container.initialize()` 일괄 처리는 초기화되지 않은 나머지 훅들을 `Promise.all`로 동시에 호출하고 시작을 중단하지 않은 채 오류를 로깅합니다. 모듈의 `onStart(app)` 훅은 `start()` 동안 의존성 순서에 따라 순차적으로 실행됩니다. 보장되는 동작은, 어떤 모듈의 `onStart`가 실행되기 전에 즉시 싱글톤들이 의존성 순서대로 `onInit`을 완료한다는 점입니다. 서로 관련 없는 프로바이더 단계 간의 절대적인 실제 시간(wall-clock) 교차 실행 순서에 의존하지 마세요.

어느 단계에서든 실패가 발생하면 시작을 중단하고, `onStart`에 도달했던 모듈들을 역순으로 각각의 `onStop`을 호출해 롤백한 다음, 컨테이너를 폐기(dispose)하고 상태를 `Failed`로 전이한 뒤 원래 오류로 거부(reject)합니다.

## 3단계 — 실행 중 {#step-3--running}

`start`와 `stop` 사이에서 애플리케이션 자체는 거의 아무 일도 하지 않습니다. 커널은 대기하면서 다음 이벤트를 수신 대기합니다:

- `stop()` 호출.
- 바인딩된 OS 시그널(`SIGTERM`, `SIGINT`, `SIGHUP`).
- 포착되지 않은 예외(uncaught exception) 또는 처리되지 않은 프로미스 거부(unhandled rejection, 설정 가능).

이 중 하나가 발생하면 커널은 `Stopping` 상태로 전이하고 종료 코디네이터를 실행합니다([종료](./shutdown.md) 참조).

## 유용한 변형 {#useful-variants}

### `createAndStartApp` — 두 호출을 한 번에 처리하고 싶을 때 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

시그니처(실제 소스 기준):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

이 함수는 `createApp(...)`를 호출하고 목록에 있는 각 `IModule` 인스턴스를 `app.use()`로 등록한 다음 `app.start()`를 대기합니다. 여기에는 클래스 생성자가 아니라 인스턴스화된 `IModule` 객체를 전달해야 합니다. `@Module` 데코레이터가 적용된 클래스나 동적 모듈(`forRoot()`)의 경우 `Application.create({ modules: [AppModule] })`를 호출한 뒤 `await app.start()`를 사용하세요. `IModule` 인스턴스를 가지고 있고 중간 단계인 `Created` 상태가 필요하지 않을 때 `createAndStartApp`을 사용합니다.

### `titan()` — 가장 간단한 진입점 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application`의 Simple API(`@omnitron-dev/titan/application`의 기본 내보내기(default export); 패키지 루트 `@omnitron-dev/titan`에는 기본 내보내기가 없음)는 모든 과정을 하나로 감쌉니다:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

스마트 기본값: 개발 환경에서는 보기 좋은(pretty) 로깅, 프로덕션 환경에서는 JSON 로깅이 적용되며, 정상 종료(graceful shutdown)가 활성화되고 탐색 경로(scan paths)가 설정됩니다. 프로토타입이나 소규모 앱에 적합하며, 프로덕션 스택에서는 구성이 명확히 드러나도록 `Application.create`를 명시적으로 사용하세요.

## 부트스트랩 진단 {#bootstrap-diagnostics}

구조화된 로그에서 각 단계를 확인하려면 `debug: true` 또는 `logging: { level: 'debug' }`를 설정하세요. 생명주기 순서를 추적하려면 `phase`와 `provider` 필드를 확인하면 됩니다.

## 안티패턴 {#anti-patterns}

- **`start`를 두 번 호출하는 것.** `app.state === 'started'`가 된 이후에 `app.start()`를 다시 호출하면 `Conflict`(`409` — `'Application is already started or starting'`) 예외가 발생합니다. 앱이 아직 `Starting` 상태일 때 동시에 들어온 호출만 진행 중인 시작 프로미스로 합쳐집니다.
- **생성자에서 로깅하는 것.** 생성자는 `LoggerModule`이 완전히 시작되기 전인 컨테이너 해석 단계에서 실행됩니다. 대신 `onInit` 또는 `onStart`를 사용하세요.
- **생성자에서 연결을 여는 것.** 생성자는 가볍게 유지해야 합니다. 비용이 큰 리소스는 `onStart`에서 여세요.
- **`start` 오류를 포착하고 계속 진행하는 것.** `start`가 실패하면 앱은 `Failed` 상태로 남습니다. 오류를 다시 던져(re-throw) 슈퍼바이저가 프로세스를 재시작하도록 하세요.
