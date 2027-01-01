---
sidebar_position: 1
id: "ko/titan/application/index"
slug: "/ko/docs/titan/application"
title: "애플리케이션"
description: "Titan 애플리케이션 커널 — 소유하는 구성 요소, 노출하는 기능, 사용 방법을 설명합니다."
locale: "ko"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# 애플리케이션 {#application}

`Application` 객체는 런타임 커널입니다. 컨테이너, 생명주기, 모듈 레지스트리, 이벤트 버스를 소유하며, 모든 Titan 프로세스에는 정확히 하나의 인스턴스가 존재합니다.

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
| `Application.create()`  | 정적 **비동기** 팩토리; 모듈과 코어 모듈을 등록하고 구성이 완료된(아직 시작되지 않은) 앱을 반환합니다 |
| `createApp`             | 동기식 `new Application(options)` — 생성자만 래핑하며, 모듈이나 코어 모듈을 등록하지 **않습니다** (`start()` 시 지연 실행됩니다) |
| `createAndStartApp()`   | 단일 호출 부트스트랩: `createApp` + 모듈별 `app.use(...)` + `app.start()` |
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

다음 세 가지 작업이 순서대로 실행됩니다.

1. `Application.create`가 컨테이너를 빌드하고 `AppModule`을 등록한 뒤 `CalculatorService`를 해석합니다(기본값: 싱글톤 스코프).
2. `app.start()`가 모든 프로바이더에 대해 생명주기 단계를 실행합니다.
3. 앱이 **실행 중** 상태가 됩니다. `CalculatorService.add` 호출은 컨테이너를 통해 디스패치됩니다.

> **네트워킹은 커널에 포함되지 않습니다.** Titan 코어 자체는 HTTP/WebSocket/TCP/Unix 전송 계층을 바인딩하지 않습니다. Netron 전송 계층은 전용 모듈을 통해(또는 `Netron`을 생성하고 전송 계층을 등록하는 자체 프로바이더 설정을 통해) 연결됩니다. 전송 계층 바인딩 패턴은 [Netron RPC](../netron.md)를 참고하시기 바랍니다.

## `Application.create` — 두 가지 오버로드 {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions`는 `IApplicationOptions`를 확장하여 모듈 연결 옵션을 제공합니다.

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
  processHandlers:         true,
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

모든 필드는 선택 사항입니다. 프레임워크가 적절한 기본값을 선택하므로, 인자 없이 호출해도(비어 있지만) 사용 가능한 애플리케이션을 반환합니다.

## 코어 모듈 {#core-modules}

`disableCoreModules`가 `false`(기본값)이면 프레임워크가 세 가지 코어 서비스를 자동으로 로드합니다.

- `ConfigModule` — 파일/환경 변수/객체/argv 소스를 지원하는 타입 기반 구성 모듈입니다. [구성](../configuration/overview.md)을 참고하시기 바랍니다.
- `LoggerModule` — pino 기반 구조화 로깅 모듈입니다. [로깅](../logging/overview.md)을 참고하시기 바랍니다.
- `Netron` (`NETRON_TOKEN`) — `config.netron`으로 구성된 싱글톤 Netron RPC 인스턴스입니다. [Netron RPC](../netron.md)를 참고하시기 바랍니다.

직접 구성, 로거, Netron 바인딩을 제공하는 경우에는 `disableCoreModules: true`를 전달합니다.

## DI 참여자로서의 애플리케이션 {#the-application-as-a-di-participant}

애플리케이션은 자신을 `ApplicationToken`이라는 키로 컨테이너에 등록합니다. 공개 API에 접근해야 하는 곳에 주입하여 사용할 수 있습니다.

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

대부분의 서비스는 `IApplication`에 직접 의존하지 말고 필요한 특정 서비스(`LoggerService`, `ConfigService`)에 의존해야 합니다. 생명주기 제어, 이벤트 구독, 런타임 메트릭처럼 커널 자체가 필요한 경우에만 `ApplicationToken`을 사용하시기 바랍니다.

## 커널이 노출하는 기능 {#what-the-kernel-exposes}

각 기능에 대한 세부 문서는 해당 페이지를 참고하시기 바랍니다.

| 기능              | 페이지                                                |
| ----------------- | ----------------------------------------------------- |
| 부트스트랩        | [부트스트랩](./bootstrap.md)                          |
| 생명주기 훅       | [생명주기](./lifecycle.md)                            |
| 우아한 종료       | [종료](./shutdown.md)                                 |
| 헬스 체크         | [헬스](./health.md)                                   |
| 이벤트            | [이벤트](./events.md)                                 |

## 관례 {#conventions}

- **프로세스당 하나의 Application.** 같은 프로세스에서 두 번째 `Application.create()`를 호출하는 것도 지원되기는 하지만, 컨테이너, 생명주기, Netron 레지스트리가 모두 프로세스 범위이므로 거의 유용하지 않습니다.
- **최상위 `await`.** `Application.create`와 `start`는 비동기 메서드입니다. 항상 최상위 레벨에서 `await`해야 합니다.
- **모든 오류를 잡지 마십시오.** `start()`에서 발생한 실패는 프로세스를 중단시켜야 합니다. 그러면 슈퍼바이저(Omnitron 오케스트레이터, systemd, K8s)가 프로세스를 재시작합니다. 오류를 잡아 계속 진행하면 불완전하게 초기화된 프로세스가 계속 실행되는 상태가 되며, 이는 바로 Titan이 피하고자 설계된 상황입니다.

→ 참고: [Omnitron 앱](../../omnitron/overview.md)
