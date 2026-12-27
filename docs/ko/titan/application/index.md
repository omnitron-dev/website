---
sidebar_position: 1
id: "ko/titan/application/index"
slug: "/ko/docs/titan/application"
title: "애플리케이션"
description: "Titan 애플리케이션 커널 — 소유하는 구성 요소, 제공하는 API 및 사용 방법."
locale: "ko"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# 애플리케이션 {#application}

`Application` 객체는 런타임 커널입니다. 컨테이너, 라이프사이클, 모듈 레지스트리, 이벤트 버스를 소유하며, 모든 Titan 프로세스마다 정확히 하나씩 존재합니다.

## 공개 인터페이스 {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| 심볼                    | 용도                                                     |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | 오케스트레이터 클래스                                    |
| `Application.create()`  | 정적 **비동기(async)** 팩토리로, 모듈과 코어 모듈을 등록하고 설정이 완료된(아직 시작되지 않은) 앱을 반환합니다 |
| `createApp`             | 동기식 `new Application(options)` — 생성자만 래핑하며, 모듈이나 코어 모듈을 등록하지 **않습니다**(해당 등록은 `start()` 시점에 지연 실행됨) |
| `createAndStartApp()`   | 단일 호출 부트스트랩: `createApp` + 각 모듈별 `app.use(...)` + `app.start()` |
| `startApp`              | 동기식 `createApp` + `await app.start()`                 |
| `IApplication`          | 공개 인터페이스                                          |
| `IApplicationOptions`   | 생성자 옵션                                              |
| `ApplicationToken`      | 프로바이더에 애플리케이션을 주입하기 위한 DI 토큰        |

## 최소 구성 앱 {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

다음 세 가지 작업이 순서대로 실행됩니다:

1. `Application.create`가 컨테이너를 빌드하고, `AppModule`을 등록하며, `CalculatorService`(기본값인 싱글톤 스코프)를 해석(resolve)합니다.
2. `app.start()`가 모든 프로바이더의 라이프사이클 단계를 실행합니다.
3. 앱이 **실행 중** 상태가 됩니다. `CalculatorService.add` 호출은 컨테이너를 통해 디스패치됩니다.

> **네트워킹은 커널에 포함되지 않습니다.** Titan의 코어는 자체적으로 HTTP/WebSocket/TCP/Unix 트랜스포트를 바인딩하지 않습니다. Netron 트랜스포트는 전용 모듈을 통해(또는 `Netron`을 생성하고 트랜스포트를 등록하는 사용자 정의 프로바이더 설정을 통해) 연결됩니다. 트랜스포트 바인딩 패턴은 [Netron RPC](../netron.md)를 참고하세요.

## `Application.create` — 두 가지 오버로드 {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions`는 모듈 연결 옵션을 추가하여 `IApplicationOptions`를 확장합니다:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

모든 필드는 선택 사항입니다. 프레임워크가 합리적인 기본값을 선택하므로, 인자 없이 호출해도(비어 있긴 하지만) 바로 사용할 수 있는 애플리케이션을 반환합니다.

## 코어 모듈 {#core-modules}

`disableCoreModules`가 `false`(기본값)일 때, 프레임워크는 다음 두 모듈을 자동으로 로드합니다:

- `ConfigModule` — 파일/환경 변수/객체/argv 소스를 지원하는 타입 지정 구성 모듈입니다. [구성](../configuration/overview.md)을 참고하세요.
- `LoggerModule` — pino 기반의 구조화된 로깅 모듈입니다. [로깅](../logging/overview.md)을 참고하세요.

자체 구성 및 로거 소스를 제공하는 경우 `disableCoreModules: true`를 전달하세요.

## DI 참여자로서의 애플리케이션 {#the-application-as-a-di-participant}

애플리케이션은 `ApplicationToken` 키로 컨테이너에 자기 자신을 등록합니다. 공개 API에 접근해야 하는 곳에 이를 주입하세요:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

대부분의 서비스는 `IApplication`에 직접 의존하지 말고, 필요한 특정 서비스(`LoggerService`, `ConfigService`)에 의존해야 합니다. `ApplicationToken`은 커널 자체의 기능(라이프사이클 제어, 이벤트 구독, 런타임 메트릭)이 필요할 때만 사용하세요.

## 커널이 제공하는 기능 {#what-the-kernel-exposes}

각 기능에 대한 세부 레퍼런스 문서를 확인하세요:

| 기능              | 문서                                                  |
| ----------------- | ----------------------------------------------------- |
| 부트스트랩        | [부트스트랩](./bootstrap.md)                          |
| 라이프사이클 훅   | [라이프사이클](./lifecycle.md)                        |
| 우아한 종료       | [종료](./shutdown.md)                                 |
| 헬스 체크         | [헬스 체크](./health.md)                              |
| 이벤트            | [이벤트](./events.md)                                 |

## 관례 {#conventions}

- **프로세스당 하나의 Application.** 동일한 프로세스에서 두 번째 `Application.create()`를 호출하는 것도 지원되지만 유용한 경우는 드뭅니다 — 컨테이너, 라이프사이클, Netron 레지스트리가 모두 프로세스 스코프이기 때문입니다.
- **최상위 `await`.** `Application.create`와 `start`는 비동기 메서드입니다. 항상 최상위 레벨에서 `await`하세요.
- **모든 에러를 잡지 마세요.** `start()`에서 발생한 실패는 프로세스를 즉시 종료(crash)시켜야 합니다. 슈퍼바이저(Omnitron 오케스트레이터, systemd, K8s)가 프로세스를 재시작합니다. 에러를 잡아 계속 진행하면 절반만 초기화된 프로세스가 계속 실행되는 상태가 되며, 이는 바로 Titan이 피하고자 설계된 상태입니다.

→ 참고: [Omnitron 앱](../../omnitron/overview.md)
