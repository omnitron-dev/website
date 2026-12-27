---
sidebar_position: 1
id: "ko/titan/application/bootstrap"
slug: "/ko/docs/titan/application/bootstrap"
title: "부트스트랩"
description: "Application.create와 start가 실제로 동작하는 방식입니다."
locale: "ko"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# 부트스트랩 {#bootstrap}

부트스트랩은 "클래스가 있다"에서 "실행 중인 서비스가 있다"로 넘어가는 다리입니다. 다음 순서대로 세 단계를 거칩니다.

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

관련 헬퍼 함수:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp`은 `Application.create`가 아닙니다.** 패키지 루트에서 내보내는
> `createApp`은 생성자(`new Application(options)`)를 감싼 얇은 동기
> 래퍼입니다. 메인 모듈이나 코어 모듈을 등록하지 않고 자동 탐색도 실행하지
> **않습니다** — 이러한 작업은 비동기 `Application.create` 팩토리 내부(또는
> `start()` 도중 지연 실행)에서 일어납니다. 처음부터 전체 연결을
> 완료하려면 `Application.create({ modules: [...] })`를 사용하세요.
> (`@omnitron-dev/titan/application`의 Simple API에는 `Application.create`에
> 바인딩된 별도의 `createApp`이 있지만, 루트 배럴에서 내보내는 것은 동기
> 버전입니다.)

`create` 내부에서 일어나는 일:

1. **Application 인스턴스** — `new Application(options)`가 컨테이너,
   생명주기 상태 머신, 모듈 레지스트리, 종료 코디네이터를 포함한
   인스턴스를 생성합니다.
2. **메인 모듈 등록** — 첫 번째 인수로 모듈 클래스를 전달한 경우 해당
   모듈이 등록됩니다.
3. **코어 모듈** — `disableCoreModules: true`로 설정하지 않는 한
   `ConfigModule`과 `LoggerModule`이 등록됩니다.
4. **자동 탐색** — `autoDiscovery: true`이거나 `scanPaths`가 설정되어
   있으면 파일 시스템에서 모듈을 탐색합니다(기본값은 비활성화).
5. **추가 모듈** — `options.modules`에 있는 항목이 이어서 등록되고,
   `options.imports`에 있는 항목은 토큰을 기준으로 임포트됩니다.
6. **루트 수준 프로바이더** — `options.providers`가 설정되어 있으면 가상
   루트 모듈이 이를 감싸 컨테이너에 각각 등록합니다.
7. **즉시 싱글톤 초기화** — 생명주기 훅이 호출될 때 모듈 간 의존성을
   해결할 수 있도록 `container.eagerlyInitialize()`가 실행됩니다.

`create`가 반환된 시점에는 컨테이너 연결이 모두 완료되었지만 **어떤
생명주기 훅도 아직 실행되지 않은 상태**입니다. 상태는 `Created`입니다.

## 2단계 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

실행 순서는 다음과 같습니다:

1. **상태 전이** — `Created → Starting`. 생명주기 상태 머신이 제어를
   넘겨받습니다.
2. **`onInit` 단계** — `OnInit`을 구현하거나 `@PostConstruct` 메서드를 가진
   모든 프로바이더가 **의존성 순서**에 따라 실행됩니다.
3. **`onStart` 단계** — `OnStart`를 구현한 모든 프로바이더가 의존성 순서에
   따라 실행됩니다. 대부분의 모듈이 이 단계에서 외부 연결을 엽니다.
4. **상태 전이** — `Starting → Started`.

`start`가 완료되면 모든 프로바이더의 `onInit`과 `onStart` 호출이 끝난
상태가 됩니다. 이제 애플리케이션은 **실행 중(live)**입니다.

> **구현 참고 사항.** 위의 단계들은 프레임워크가 보장하는 *계약*이지,
> `_doStart` 내부의 호출 순서를 글자 그대로 1:1로 나타낸 것은 아닙니다.
> 실제로 Nexus 컨테이너는 `Application.create` 내부에서 실행되는 즉시
> 싱글톤 초기화 도중에 대부분의 프로바이더 `onInit` / `@PostConstruct`
> 훅을 실행하며(`start` 마지막에 `container.initialize()`로 최종 정리 스윕을
> 수행), 모듈의 `onStart` 훅은 `start` 도중에 실행됩니다. 보장되는 점은 각
> 프로바이더의 `onInit`이 자신의 `onStart`보다 먼저 완료되며 둘 다 의존성
> 순서를 준수한다는 것입니다. 서로 관련 없는 프로바이더 간의 절대적인
> 시계열적 실행 교차 순서에는 의존하지 마세요.

어느 단계에서든 오류가 발생하면 시작을 중단하고, `onStart`까지 도달했던
모듈들을 역순으로 `onStop`을 호출해 롤백한 뒤, 컨테이너를 해제하고 `Failed`
상태로 전이하며 원래 오류와 함께 거부(reject)합니다.

## 3단계 — 실행 중 {#step-3--running}

`start`와 `stop` 사이에서 애플리케이션 자체는 거의 아무것도 하지 않습니다.
커널은 다음 이벤트를 수신 대기합니다:

- `stop()` 호출.
- 바인딩된 OS 시그널(`SIGTERM`, `SIGINT`, `SIGHUP`).
- 포착되지 않은 예외(uncaught exception) 또는 처리되지 않은 프로미스
  거부(unhandled rejection)(설정 가능).

이 중 하나가 발생하면 커널은 `Stopping` 상태로 전이하고 종료 코디네이터를
실행합니다([종료](./shutdown.md) 참고).

## 유용한 변형 함수 {#useful-variants}

### `createAndStartApp` — 두 호출을 한 번에 실행하고 싶을 때 {#createandstartapp--when-you-want-both-calls-together}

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

이 함수는 `createApp(...)`을 호출한 뒤 목록에 있는 모듈을 `app.use()`로
등록하고, 이어서 `app.start()`를 대기합니다. 중간의 `Created` 상태가
필요하지 않을 때 사용하세요.

### `titan()` — 가장 간단한 진입점 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application`의 Simple API(패키지의 기본 내보내기로도
다시 내보내짐)는 모든 과정을 하나로 감싸 제공합니다:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

스마트 기본값이 적용됩니다: 개발 환경에서는 보기 좋은(pretty) 로깅,
프로덕션 환경에서는 JSON 로깅, 정상 종료(graceful shutdown) 활성화, 스캔
경로 설정이 포함됩니다. 프로토타입이나 소규모 앱에 사용하고, 프로덕션
스택에서는 설정이 명확히 드러나도록 `Application.create`를 명시적으로
사용하세요.

## 부트스트랩 진단 {#bootstrap-diagnostics}

구조화된 로그에서 각 단계를 확인하려면 `debug: true` 또는
`logging: { level: 'debug' }`를 설정하세요. `phase`와 `provider` 필드를
확인하면 생명주기 실행 순서를 추적할 수 있습니다.

## 안티패턴 {#anti-patterns}

- **`start`를 두 번 호출하는 것.** 첫 번째 시작이 성공한 이후에는 아무
  작업도 하지 않지만(no-op), 멱등성에 의존하면 버그가 가려질 수
  있습니다.
- **생성자에서 로깅하는 것.** 생성자는 `LoggerModule`이 완전히 시작되기
  전인 컨테이너 해결 단계에서 실행됩니다. 대신 `onInit`이나 `onStart`를
  사용하세요.
- **생성자에서 연결을 여는 것.** 생성자는 가볍게 유지해야 합니다. 비용이
  큰 리소스는 `onStart`에서 여세요.
- **`start` 오류를 잡아내고 계속 진행하는 것.** `start`에 실패하면 앱은
  `Failed` 상태에 머무릅니다. 오류를 다시 던져(re-throw) 프로세스
  관리자가 프로세스를 재시작하도록 하세요.
