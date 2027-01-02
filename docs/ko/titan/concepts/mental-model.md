---
sidebar_position: 3
id: "ko/titan/concepts/mental-model"
slug: "/ko/docs/titan/concepts/mental-model"
title: "멘탈 모델"
description: "Netron 와이어 계약, DI 서비스 내부 동작, 모듈 라이프사이클이라는 세 가지 관점에서 실행 중인 Titan 애플리케이션을 이해합니다."
locale: "ko"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# 멘탈 모델 {#mental-model}

실행 중인 Titan 애플리케이션의 구조를 세 가지 관점에서 살펴봅니다.

## 관점 1 — 프로세스 외부에서 바라보기 {#viewpoint-1--from-outside-the-process}

네트워크 관점에서 볼 때 Titan 서비스는 **버전 식별자 뒤에 배치된 이름 있는 메서드들의 집합**입니다. 식별자는 `name@semver` 형식이며, 메서드는 `@Public`으로 표시된 모든 메서드이고, 와이어 포맷은 Netron입니다(원하는 트랜스포트를 선택할 수 있습니다).

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

클라이언트는 어떤 DI 컨테이너가 서비스를 인스턴스화했는지, 어떤 모듈이 서비스를 선언했는지, 또는 어떤 라이프사이클 단계가 실행 중인지 신경 쓰지 않습니다. 클라이언트가 관심을 갖는 것은 오직 와이어 계약뿐입니다. **와이어 계약이 곧 TypeScript 인터페이스입니다.**

## 관점 2 — 서비스 메서드 내부에서 바라보기 {#viewpoint-2--from-inside-a-service-method}

메서드 본문 내부에서 서비스는 평범한 TypeScript 클래스입니다.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

메서드 본문에서는 직접 보이지 않지만 실제로 동작하는 요소들은 다음과 같습니다.

- 컨테이너는 이 객체를 단 한 번만 인스턴스화하고(기본 스코프: Singleton), 모든 호출에서 이를 재사용합니다.
- `this.logger`는 `LoggerModule`에서 제공됩니다(`logger.child({ service: 'orders' })` 또는 `@Logger('orders')`를 통해 스코프를 지정할 수도 있습니다).
- `@Contract(OrdersContract)`가 `@Service` 위에 위치하므로, Netron은 메서드 본문이 실행되기 *전에* `IdSchema`를 기준으로 `id` 인자를 검증합니다(일치하지 않으면 `TitanError` `400 INVALID_ARGUMENT`를 throw하며, `422 ValidationError`를 사용하는 `@Validate` 또는 `output` 검증의 경우 `ValidationMiddleware`로 래핑해야 합니다).
- 인그레스 미들웨어에 `@omnitron-dev/titan/tracing`을 설치하면(`extractTraceparent` + `withTrace`), 비동기 스코프 전반에서 `currentTrace()`가 계속 바인딩된 상태로 유지됩니다(참고로 `v0.4.51`에서는 Netron이 `traceparent` 헤더를 자동으로 전파하지 않으므로, 아웃바운드 헤더는 `formatTraceparent`를 통해 명시적으로 연결해야 합니다).
- 에러의 와이어 동작 방식은 트랜스포트에 따라 달라집니다.
  - `TitanError`(`NetronError`, `HttpError`, `ValidationError` 같은 하위 클래스 포함)는 모든 트랜스포트에서 `code`, `httpStatus`, `message`, `details`가 손실 없이 그대로 전달됩니다.
  - **HTTP**를 통해 throw된 일반 `Error` / `TypeError`는 `toTitanError`를 거쳐 `500 INTERNAL_ERROR`로 반환됩니다. **바이너리 트랜스포트**(WebSocket, TCP, Unix)에서는 msgpack 직렬화기가 ext `126`을 통해 표준 `Error` 하위 클래스를 인코딩하여, 기본적으로 스택 트레이스는 제거하면서도 클래스 정체성과 메시지는 보존합니다([직렬화](../netron/serialization.md) 참고).

  이는 에러 메시지에 무엇을 담을지에 있어 중요합니다. 바이너리 트랜스포트에서는 **메시지가 있는 그대로 전달되므로**, `throw new Error(\`bad password for ${user}\`)`와 같이 작성하면 해당 문자열이 호출자에게 그대로 전송됩니다. 예상되는 실패에 대해서는 클라이언트 노출용으로 의도적으로 작성한 메시지와 함께 `TitanError`를 throw하고, 민감한 세부 정보는 별도로 로깅하세요.

개발자는 이러한 요소들이 없는 것처럼 메서드를 작성하면 됩니다. 프레임워크가 이를 자동으로 연결해 줍니다.

## 관점 3 — 라이프사이클 관점에서 바라보기 {#viewpoint-3--from-the-lifecycles-perspective}

라이프사이클 상태 머신은 애플리케이션을 **위상 정렬된 프로바이더 집합**으로 봅니다.

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

프레임워크는 다음을 보장합니다.

- 프로바이더의 `onInit`은 해당 프로바이더가 의존하는 모든 대상의 `onInit`이 완료된 후에만 호출됩니다.
- 프로바이더는 소유 모듈이 역방향 모듈 의존성 순서로 `onStop` / `onDestroy`를 실행하기 전에 먼저 정리됩니다(`onDestroy` / `dispose` / `@PreDestroy`).
- 즉시 실행되는(eager) `onInit` 도중 실패가 발생하면 `Application.create()`가 reject되며, 모듈 `onStart` 도중 실패가 발생하면 이미 시작된 모듈들을 `onStop`으로 롤백하고 컨테이너를 dispose합니다.
- (타임아웃 없이) `onStop` / `onDestroy` 도중 실패가 발생하면 이를 로깅하고 나머지 모듈 및 프로바이더에 대한 정리 작업을 계속 진행합니다.

이는 현대적인 DI 프레임워크(Spring, Guice, Dagger)가 제공하는 것과 동일한 보장입니다. 라이프사이클 상태 구현은 [소스 저장소](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts)에서 확인할 수 있습니다. 해당 소스 파일은 공식 지원되는 패키지 임포트 경로가 아니므로, 공개된 [애플리케이션 및 라이프사이클 API](../../reference/api-index.mdx)를 사용하세요.

## 내재화해야 할 세 가지 핵심 원칙 {#three-things-to-internalise}

### 1. 컨테이너가 곧 전체 세계입니다 {#1-the-container-is-the-world}

"X는 어디에서 오는가?"라는 의문이 든다면, 답은 언제나 "컨테이너가 어떤 모듈에 선언된 프로바이더로부터 이를 해결(resolve)했다"입니다. 예외는 없습니다. 전역 변수는 존재하지 않습니다. `Object`에 저장되거나 `state.ts` 파일에서 임포트되는 싱글톤도 없습니다. 모듈 수준 상태에 의존하고 싶어진다면, 그것은 Titan의 모델을 벗어나고 있다는 신호입니다.

### 2. 메서드는 그저 메서드일 뿐입니다 {#2-methods-are-just-methods}

`@Public` 메서드는 Netron이 디스패치할 수 있다는 점을 제외하면 private 메서드와 다를 바 없습니다. 같은 클래스 내부에서 `this.findById(...)`를 호출할 수 있으며, 이는 일반적인 메서드 호출입니다. 같은 프로세스 내의 다른 서비스에서 `other.findById(...)`를 호출할 수도 있으며, 이 역시 일반적인 메서드 호출입니다. 호출이 네트워크 경계를 넘을 때만 Netron이 개입하며, 그 개입조차 메서드 본문에는 보이지 않습니다.

Titan 서비스 테스트가 쉬운 이유가 바로 여기에 있습니다. 목(mock) 의존성을 넣어 클래스를 인스턴스화하고 메서드를 직접 호출하면 됩니다. 와이어 계층 자체를 테스트하는 경우가 아니라면 "테스트 클라이언트"가 필요하지 않습니다.

### 3. 프레임워크는 뒤로 물러납니다 {#3-the-framework-gets-out-of-the-way}

`Application`이 시작되고 나면, 프레임워크는 요청 처리 중에 거의 아무 일도 하지 않습니다. Netron이 패킷을 디코딩하고, 맵에서 서비스를 조회하며, 파라미터를 검증하고, 메서드를 호출한 뒤 결과를 인코딩할 뿐입니다. 매 호출마다 컨테이너를 조회하지 않으며(서비스는 기본적으로 싱글톤이므로 인스턴스가 이미 메모리에 존재합니다), 라이프사이클도 개입하지 않습니다(`onStart`가 이미 완료되었고 `onStop`을 대기하고 있을 뿐입니다).

여러분은 Node.js 프로세스 위에서 TypeScript 메서드를 실행하고 있는 것입니다. 프레임워크는 그 주변을 감싸는 스캐폴딩일 뿐, 매 호출마다 개입하는 인터프리터가 아닙니다.

## 성능에 미치는 의미 {#what-this-means-for-performance}

Titan 서비스의 핫 패스(hot path)는 다음과 같습니다.

1. 트랜스포트가 바이트를 수신합니다.
2. msgpack이 이를 요청으로 역직렬화합니다.
3. 서비스 디스크립터를 조회합니다(Map 조회 1회).
4. 파라미터를 검증합니다(사전 컴파일된 Zod 검증기).
5. 메서드를 호출합니다.
6. 결과를 직렬화합니다.
7. 트랜스포트가 바이트를 전송합니다.

3~6단계가 프레임워크 코드입니다. 이 단계들은 호출당 O(1)입니다. DI 컨테이너는 핫 패스에 있지 않습니다. 라이프사이클도 핫 패스에 있지 않습니다. 이벤트 버스 역시 핫 패스에 있지 않습니다.

처리량(throughput)을 높이기 위해 Titan을 튜닝한다는 것은 곧 메서드 본문, 검증 스키마, 그리고 트랜스포트 구성을 튜닝하는 것을 의미합니다. 프레임워크 자체는 런타임에 사실상 보이지 않을 정도로 오버헤드가 적습니다.

Titan이 컨테이너를 빌드하고 트랜스포트를 시작하는 순서는 [애플리케이션 부트스트랩](../application/bootstrap.md)을 참고하세요.
