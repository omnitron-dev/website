---
sidebar_position: 1
id: "ko/titan/application/bootstrap"
slug: "/ko/docs/titan/application/bootstrap"
title: "부트스트랩"
description: "Application.create와 start가 실제로 동작하는 방식입니다."
locale: "ko"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# 부트스트랩 {#bootstrap}

부트스트랩은 "클래스가 준비된 상태"에서 "실행 중인 서비스"로 넘어가는 다리 역할을 합니다. 다음 세 단계가 순서대로 진행됩니다.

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

> **`createApp`은 `Application.create`가 아닙니다.** 패키지 루트와 `@omnitron-dev/titan/application`은 모두 생성자(`new Application(options)`)를 감싸는 동일한 얇은 동기 래퍼 `createApp`을 내보냅니다. 이 함수는 메인 모듈이나 코어 모듈을 등록하지 않으며 자동 탐색도 실행하지 않습니다 — 이러한 작업은 비동기 `Application.create` 팩토리 내부(또는 `start()` 도중 지연 방식)에서 수행됩니다. 처음부터 전체 구성을 연결하려면 `Application.create({ modules: [...] })`를 사용하세요.

`create` 내부에서 일어나는 일:

1. **애플리케이션 인스턴스** — `new Application(options)`가 컨테이너, 생명 주기 상태 머신, 모듈 레지스트리, 종료 코디네이터를 포함한 인스턴스를 생성합니다.
2. **메인 모듈 등록** — 첫 번째 인수로 모듈 클래스를 전달했다면 해당 모듈을 등록합니다.
3. **코어 서비스** — `disableCoreModules: true`가 설정되지 않은 한, `ConfigModule`, `LoggerModule`, **그리고** 싱글톤 `Netron` 인스턴스(`NETRON_TOKEN`, `config.netron`으로 구성됨)가 등록됩니다.
4. **자동 탐색** — `autoDiscovery: true` 또는 `scanPaths`가 설정되어 있으면 파일 시스템에서 모듈을 탐색합니다(기본값은 비활성화).
5. **추가 모듈** — `options.modules`에 포함된 모듈이 이어서 등록되고, `options.imports`에 포함된 항목은 토큰으로 가져옵니다.
6. **루트 수준 프로바이더** — `options.providers`가 설정되어 있으면 각 `[token, providerDef]` 튜플이 컨테이너에 직접 등록됩니다(`{ override: true }` 없이 등록되므로 기존 모듈 토큰과 충돌하면 `DuplicateRegistrationError`가 발생합니다).
7. **즉시 싱글톤 초기화** — `container.eagerlyInitialize()`가 실행되어 즉시(eager) 싱글톤들을 해석합니다(이 시점에 `@PostConstruct` / `onInit()` 훅이 바로 실행되며, 즉시 프로바이더의 `onInit()`에서 오류가 발생하면 `app.start()`에 도달하기 전에 `Application.create()` 자체가 거부됩니다).

`create`가 반환된 시점에는 컨테이너 연결과 즉시 프로바이더 초기화가 완료되어 있지만, 모듈 `onStart` 훅은 아직 실행되지 않은 상태입니다. 애플리케이션 상태는 `Created`입니다.

## 2단계 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

순서대로 일어나는 일:

1. **상태 전이** — `Created → Starting`. 생명 주기 상태 머신이 제어를 넘겨받습니다.
2. **`onInit` 단계(프로바이더)** — `OnInit`을 구현했거나 `@PostConstruct` 메서드를 가진 모든 프로바이더가 **의존성 순서**에 따라 실행됩니다.
3. **`onStart` 단계(모듈 및 앱 훅)** — `onStart(app)`을 구현한 모든 등록된 `@Module` 클래스가 모듈 의존성 순서대로 실행되고, 이어서 `app.onStart()` 콜백들이 실행됩니다. (Nexus DI는 개별 `@Injectable()` / `@Service()` 프로바이더에 대해서는 `onStart()`를 호출하지 **않습니다** — [생명 주기](./lifecycle.md)를 참고하세요.)
4. **상태 전이** — `Starting → Started`.

`start`가 이행(resolve)된 후에는 프로바이더의 `onInit`과 모듈의 `onStart`가 모두 실행된 상태가 됩니다. 이제 애플리케이션은 **실행 중(live)**입니다.

> **구현 참고.** 위의 단계들은 프레임워크가 보장하는 *규약(contract)*이지 `_doStart` 내부 호출 순서의 문자 그대로 1:1 대응은 아닙니다. 실제로는 Nexus 컨테이너가 `Application.create` 내부에서 실행되는 즉시 싱글톤 초기화 도중에 대부분의 프로바이더 `onInit` / `@PostConstruct` 훅을 실행하고(`start`의 끝부분에서 최종 `container.initialize()` 스윕을 수행합니다), 모듈 `onStart` 훅은 `start` 도중에 실행합니다. 보장되는 점은, 각 프로바이더의 `onInit`은 해당 `onStart`보다 먼저 완료되며 두 단계 모두 의존성 순서를 따른다는 것입니다. 서로 무관한 프로바이더들의 단계가 절대적인 실행 시간 상으로 어떻게 엇갈려 실행되는지에 의존하지 마세요.

어느 단계에서든 오류가 발생하면 시작이 중단되고, `onStart`까지 도달했던 모듈들을 (역순으로) `onStop`을 통해 롤백한 뒤 컨테이너를 정리(dispose)하고 `Failed` 상태로 전이하며 원래 오류로 거부(reject)합니다.

## 3단계 — 실행 중 {#step-3--running}

`start`와 `stop` 사이에서 애플리케이션 자체는 거의 아무 작업도 하지 않습니다. 커널은 대기하면서 다음 신호를 수신 대기합니다:

- `stop()` 호출.
- 바인딩된 OS 시그널(`SIGTERM`, `SIGINT`, `SIGHUP`).
- 처리되지 않은 예외 또는 미처리 프로미스 거부(설정 가능).

이 중 하나가 발생하면 커널은 `Stopping` 상태로 전이하고 종료 코디네이터를 실행합니다([종료](./shutdown.md) 참고).

## 유용한 변형 API {#useful-variants}

### `createAndStartApp` — 두 호출을 한 번에 처리할 때 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

이 함수는 `createApp(...)`을 호출하고 목록에 있는 모든 모듈을 `app.use()`로 등록한 다음 `app.start()`를 대기합니다. 중간 상태인 `Created`가 필요하지 않을 때 사용하세요.

### `titan()` — 가장 간단한 진입점 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application`의 Simple API(`@omnitron-dev/titan/application`의 기본 내보내기이며, 패키지 루트 `@omnitron-dev/titan`에는 기본 내보내기가 없습니다)는 모든 과정을 하나로 감싸 줍니다:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

스마트 기본값: 개발 환경에서는 보기 좋은(pretty) 로깅, 프로덕션에서는 JSON 로깅, 정상 종료(graceful shutdown) 활성화, 스캔 경로 설정이 적용됩니다. 프로토타입이나 소규모 앱에 사용하고, 프로덕션 스택에서는 설정이 명확히 드러나도록 `Application.create`를 명시적으로 사용하세요.

## 부트스트랩 진단 {#bootstrap-diagnostics}

`debug: true` 또는 `logging: { level: 'debug' }`를 설정하면 구조화된 로그에서 각 단계를 확인할 수 있습니다. 생명 주기 실행 순서를 추적하려면 `phase` 및 `provider` 필드를 확인하세요.

## 안티패턴 {#anti-patterns}

- **`start`를 두 번 호출하기.** `app.state === 'started'`가 된 후 두 번째로 `app.start()`를 호출하면 `Conflict`(`409` — `'Application is already started or starting'`) 오류가 발생합니다. 앱이 아직 `Starting` 상태일 때의 동시 호출만 진행 중인 시작 프로미스로 합쳐집니다.
- **생성자에서 로깅하기.** 생성자는 `LoggerModule`이 완전히 시작되기 전인 컨테이너 해석 단계에서 실행됩니다. 대신 `onInit` 또는 `onStart`를 사용하세요.
- **생성자에서 연결 열기.** 생성자는 가벼워야 합니다. 비용이 큰 리소스는 `onStart`에서 여세요.
- **`start` 오류를 잡아내고 계속 진행하기.** 실패한 `start`는 앱을 `Failed` 상태로 남겨 둡니다. 오류를 다시 던져 슈퍼바이저가 프로세스를 재시작하도록 하세요.
