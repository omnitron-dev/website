---
sidebar_position: 3
id: "ko/titan/concepts/mental-model"
slug: "/ko/docs/titan/concepts/mental-model"
title: "멘탈 모델"
description: "실행 중인 Titan 앱을 이해하는 방법."
locale: "ko"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "9e6be04ec635ceea"
---

# 멘탈 모델 {#mental-model}

실행 중인 Titan 앱의 전체 그림을 세 가지 관점에서 살펴봅니다.

## 관점 1 — 프로세스 외부에서 보기 {#viewpoint-1--from-outside-the-process}

네트워크 관점에서 본 Titan 서비스는 **버전이 지정된 식별자 뒤에 있는 이름 붙은 메서드들의 집합**입니다. 식별자는 `name@semver` 형태이고, 메서드는 `@Public`으로 표시된 모든 메서드이며, 와이어 포맷은 Netron입니다(원하는 트랜스포트를 선택할 수 있습니다).

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

클라이언트는 어떤 DI 컨테이너가 서비스를 인스턴스화했는지, 어떤 모듈이 이를 선언했는지, 또는 어떤 라이프사이클 단계가 실행 중인지 신경 쓰지 않습니다. 클라이언트가 신경 쓰는 것은 오직 와이어 계약(wire contract)뿐입니다. **와이어 계약은 곧 TypeScript 인터페이스입니다.**

## 관점 2 — 서비스 메서드 내부에서 보기 {#viewpoint-2--from-inside-a-service-method}

메서드 본문 내부에서 서비스는 평범한 TypeScript 클래스입니다.

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

메서드 본문에서는 보이지 *않지만* 실제로 동작하는 것들은 다음과 같습니다.

- 컨테이너가 이 객체를 정확히 한 번만 인스턴스화했으며(기본 스코프: Singleton), 모든 호출에서 이를 재사용합니다.
- `this.logger`가 서비스 이름에 바인딩되어 있으므로, 모든 로그 라인에 `service: 'orders'`가 자동으로 포함됩니다.
- `id` 파라미터는 메서드 본문이 실행되기 *전에* `IdSchema`를 기준으로 검증됩니다.
- 현재 비동기 스코프에 추적(trace) 컨텍스트가 연결되어 있으며, 이 메서드에서 다른 서비스를 호출하면 해당 컨텍스트가 전파됩니다.
- 이 메서드가 던지는(throw) 모든 예외는 **고유의 클래스 그대로** 클라이언트에 전달됩니다. `TitanError`는 `code`, `message` 및 세부 정보를 포함한 `TitanError`로 도착하며, 일반 `Error`는 `Error`로, `TypeError`는 `TypeError`로 도착합니다. 직렬화기(serializer)가 `TitanError`와 함께 표준 에러들을 등록하므로, 클래스 정체성이 와이어를 넘어 그대로 유지됩니다. `NetronError` 클래스나 `InternalError` 래퍼는 존재하지 않습니다.

  이 점은 에러 메시지에 무엇을 넣을지 결정할 때 중요합니다. **메시지는 그대로 전달되므로**, `throw new Error(\`bad password for ${user}\`)`라고 작성하면 해당 문자열이 호출자에게 그대로 전송됩니다. 기본적으로 제거되는 부분은 스택 트레이스이며([직렬화](../netron/serialization.md) 참조), 메시지는 제거되지 않습니다. 클라이언트가 보아야 하는 내용은 의도된 메시지를 담은 `TitanError`로 던지고, 상세 정보는 별도로 로그에 남기세요.

여러분은 이러한 요소들이 없는 것처럼 메서드를 작성하면 됩니다. 프레임워크가 이를 알아서 연결해 줍니다.

## 관점 3 — 라이프사이클 관점에서 보기 {#viewpoint-3--from-the-lifecycles-perspective}

라이프사이클 상태 머신은 애플리케이션을 **위상 정렬된(topologically ordered) 프로바이더 집합**으로 봅니다.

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

프레임워크는 다음을 보장합니다.

- 프로바이더의 `onInit`은 모든 의존성의 `onInit`이 완료(resolve)된 후에만 호출됩니다.
- 프로바이더의 `onStop`은 어떤 의존성의 `onStop`보다도 먼저 호출됩니다.
- `onInit` 중 실패가 발생하면 전체 시작 프로세스가 중단되며, 부분적으로 초기화된 프로바이더들은 정리(cleanup) 과정에서 `onStop`이 호출됩니다.
- `onStop` 중 실패가 발생하더라도 종료 프로세스는 중단되지 않습니다. 실패 내용이 로그에 기록되고 다음 프로바이더의 `onStop`이 실행됩니다.

이는 현대 DI 프레임워크(Spring, Guice, Dagger)가 제공하는 것과 동일한 보장입니다. 라이프사이클 상태 구현은 [소스 리포지토리](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/application/_internal/lifecycle-state.ts)에서 확인할 수 있습니다. 해당 소스 파일은 공식 지원되는 패키지 임포트 대상이 아니므로, 공개 [애플리케이션 및 라이프사이클 API](../../reference/api-index.mdx)를 사용하세요.

## 내재화해야 할 세 가지 핵심 원칙 {#three-things-to-internalise}

### 1. 컨테이너가 곧 전부입니다 {#1-the-container-is-the-world}

"X는 어디에서 오는가?"라는 의문이 들 때, 답은 언제나 "어느 모듈에 선언된 프로바이더로부터 컨테이너가 해석(resolve)해 온 것"입니다. 예외는 없습니다. 전역 변수(global)는 없습니다. `Object`에 저장되거나 `state.ts` 파일에서 임포트되는 싱글톤도 없습니다. 모듈 레벨 상태에 손이 간다면, Titan의 모델에서 벗어나고 있는 것입니다.

### 2. 메서드는 그저 메서드일 뿐입니다 {#2-methods-are-just-methods}

`@Public` 메서드는 Netron이 디스패치할 수 있다는 점을 제외하면 private 메서드와 다를 바 없습니다. 같은 클래스 내부에서 `this.findById(...)`를 호출하면 일반적인 메서드 호출입니다. 같은 프로세스 내의 다른 서비스에서 `other.findById(...)`를 호출해도 일반적인 메서드 호출입니다. 호출이 와이어를 건너갈 때만 Netron이 개입하며, 그 개입조차 메서드 본문에는 보이지 않습니다.

Titan 서비스를 테스트하기 쉬운 이유가 바로 여기에 있습니다. 모의(mock) 의존성으로 클래스를 인스턴스화하고 메서드를 직접 호출하면 됩니다. 와이어 계층 자체를 테스트하는 경우가 아니라면 "테스트 클라이언트"가 필요하지 않습니다.

### 3. 프레임워크는 뒤로 물러납니다 {#3-the-framework-gets-out-of-the-way}

`Application`이 시작되고 나면, 요청 처리 중에 프레임워크가 하는 일은 거의 없습니다. Netron은 패킷을 디코딩하고, 맵에서 서비스를 조회하며, 파라미터를 검증하고, 메서드를 호출한 뒤, 결과를 인코딩합니다. 매 호출마다 컨테이너를 조회하지 않습니다(서비스는 기본적으로 싱글톤이므로 인스턴스가 이미 메모리에 존재합니다). 라이프사이클도 조회하지 않습니다(`onStart`가 완료되었고 `onStop`을 기다리고 있을 뿐입니다).

여러분은 Node.js 프로세스 위에서 TypeScript 메서드를 실행하고 있는 것입니다. 프레임워크는 주변을 감싸는 스캐폴딩일 뿐, 매 호출을 해석하는 인터프리터가 아닙니다.

## 성능에 미치는 영향 {#what-this-means-for-performance}

Titan 서비스의 핫 패스(hot path)는 다음과 같습니다.

1. 트랜스포트가 바이트를 수신합니다.
2. msgpack이 바이트를 요청 객체로 역직렬화합니다.
3. 서비스 디스크립터를 조회합니다(Map 조회 1회).
4. 파라미터를 검증합니다(사전 컴파일된 Zod 검증기).
5. 메서드를 호출합니다.
6. 결과를 직렬화합니다.
7. 트랜스포트가 바이트를 전송합니다.

3~6단계가 프레임워크 코드입니다. 이 단계들은 호출당 O(1)입니다. DI 컨테이너는 핫 패스에 포함되지 않습니다. 라이프사이클도 핫 패스에 포함되지 않습니다. 이벤트 버스도 핫 패스에 포함되지 않습니다.

처리량(throughput)을 위해 Titan을 튜닝할 때 실제로 튜닝하게 되는 대상은 메서드 본문, 검증 스키마, 그리고 트랜스포트 설정입니다. 프레임워크 자체는 런타임에 사실상 보이지 않을 정도로 가볍습니다.

Titan이 컨테이너를 빌드하고 트랜스포트를 시작하는 순서는 [애플리케이션 부트스트랩](../application/bootstrap.md)을 참고하세요.
