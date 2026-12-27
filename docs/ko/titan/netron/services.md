---
sidebar_position: 1
id: "ko/titan/netron/services"
slug: "/ko/docs/titan/netron/services"
title: "서비스"
description: "@Service, @Public, 서비스 디스크립터 및 피어를 설명합니다."
locale: "ko"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# 서비스 {#services}

Netron 서비스는 프레임워크가 네트워크(wire)상의 이름과 버전이 지정된 식별자에 바인딩하는 TypeScript 클래스입니다.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

식별자의 형식은 `name@semver`입니다. 이름과 버전이 합쳐져 서비스의 *공개 식별자(public identity)*를 이루며, 클라이언트가 `queryInterface`에 전달하는 값이 바로 이 식별자입니다.

버전은 단순한 구현 세부 사항이 아니라 식별자의 일부입니다. `users@1.0.0`과 `users@2.0.0`은 동일한 앱에 공존하고, 서로 다른 메서드 시그니처를 노출하며, 특정 버전을 고정해 지정한 클라이언트로부터 각각 호출될 수 있는 **서로 다른 서비스**입니다.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

이 방식이 API 버전을 관리하는 표준 방법입니다. 클라이언트는 자신이 작성된 시점의 버전을 고정해 사용하고, 서버는 클라이언트가 마이그레이션할 때까지 여러 버전을 나란히 실행할 수 있습니다.

## `@Public()` — 명시적 노출 {#public--opt-in-exposure}

메서드는 기본적으로 프로세스 내부 전용입니다. `@Public()`은 해당 메서드를 RPC로 호출 가능하도록 표시합니다.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

이는 *의도적인* 제약 장치입니다. 많은 프레임워크가 모든 public 메서드를 자동으로 노출하지만, Netron은 그렇게 하지 않습니다. 프로세스 내부에서는 문제없어 보이는 메서드라도 외부에 노출되면 위험할 수 있기 때문입니다(예: 내부 전용 작업, 유효성 검사를 우회하는 헬퍼 메서드, 지원 중단된 라우트). `@Public()`을 사용하면 메서드마다 노출 여부를 명시적으로 결정해야 합니다.

## 서비스 디스크립터 {#service-descriptors}

`@Service` 클래스를 등록하면 Netron은 `reflect-metadata` 디자인 타입으로 구성된 레코드인 *서비스 메타데이터*를 추출합니다.

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(리플렉션은 전체 스키마가 아니라 `Promise`, `String`, `Object`와 같은 런타임 *타입 이름*을 기록합니다. 제네릭 타입 인수는 소거됩니다.)

`queryInterface<T>()`는 바로 이 메타데이터를 기준으로 대상을 확인합니다. 제네릭 `<T>`는 클라이언트 측에서 제공하는 TypeScript 인터페이스이며, 네트워크(wire)를 통해 전달되는 것은 위의 메타데이터입니다.

디스크립터 메타데이터는 `@Service` 데코레이터가(`reflect-metadata`를 통해) 클래스에 기록하며, 서비스가 노출될 때 다시 읽어 들입니다. 로컬 피어에는 실행 중인 `Netron` 인스턴스를 통해 접근할 수 있습니다.

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Omnitron 콘솔도 오퍼레이터 서비스를 통해 동일한 메타데이터를 노출합니다.

## 서비스 버전 선택 {#selecting-a-service-version}

HTTP 트랜스포트와 영구(persistent) Netron 트랜스포트는 이름을 동일한 방식으로 해석합니다. 호출자가 `orders`를 요청할 때 `orders`처럼 버전이 지정되지 않고 정확히 일치하는 게시(publication)가 있으면 `orders@2.0.0`보다 우선합니다. 버전이 없는 게시가 존재하지 않는다면, 버전을 한정하지 않은 요청은 유효한 시맨틱 버전 중 가장 높은 버전을 선택합니다. `orders@1.0.0`처럼 버전을 명시한 요청은 정확히 해당 버전의 게시를 필요로 하며, 다른 버전으로 폴백하지 않습니다. 등록 순서는 이 결정에 영향을 주지 않습니다. 하나의 게시를 제거해도 나머지 버전은 계속 사용할 수 있습니다. 애플리케이션이 특정 와이어 계약에 의존한다면 명시적 버전을 사용하십시오.

## 피어 {#peers}

Netron의 런타임 모델에는 두 가지 피어 타입이 있습니다.

- **`LocalPeer`** — 현재 프로세스를 나타냅니다. 등록된 서비스 집합을 소유하며 `Application`당 하나씩 존재합니다.
- **`RemotePeer`** — 다른 프로세스에 대한 프록시입니다. 프록시에 대한 호출은 RPC 패킷으로 마샬링됩니다.

애플리케이션의 `LocalPeer`는 `app.netron?.getLocalPeer()`를 통해 접근할 수 있습니다. 프레임워크가 대신 서비스를 연결해 주므로 직접 다룰 일은 거의 없습니다.

`RemotePeer`는 클라이언트 측 뷰입니다. `netron.connect(address)`가 `RemotePeer`를 반환하며, 해당 인스턴스의 `queryInterface<T>('name@version')`를 통해 타입이 지정된 프록시를 얻을 수 있습니다.

## 로컬 호출과 원격 호출 — 동일한 코드 {#local-vs-remote-calls--the-same-code}

같은 프로세스 내의 서비스는 RPC를 거치지 않고 일반 메서드처럼 호출할 수 있습니다.

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

프레임워크는 `users`가 로컬 프로바이더임을 감지하고 호출을 직접 라우팅합니다. 직렬화도, 트랜스포트도, 미들웨어도 거치지 않습니다. 동일한 코드를 프로세스 외부에서 실행하면 네트워크(wire)를 통해 전달됩니다.

즉, **어디에서 호출되는지와 무관하게 동일한 방식으로 서비스를 작성할 수 있습니다**. 원격 통신과 로컬 호출 간의 최적화는 보이지 않게 처리됩니다.

## 하나의 클래스에 여러 서비스를 둘 수 있나요? 아니요. {#multiple-services-per-class-no}

하나의 클래스 = 하나의 서비스 = 하나의 식별자입니다. 클래스에 서로 다른 서비스에 속하는 메서드가 있다면 두 개의 클래스로 분리하십시오.

이는 의도된 설계입니다. 관련 없는 메서드들을 하나의 서비스에 몰아넣으면 와이어 계약의 일관성이 떨어지고 버전 관리가 복잡해집니다.

## 서비스 수준 데코레이터 {#service-level-decorators}

메서드 수준 데코레이터 외에도 **클래스** 수준에 `@Auth`를 적용할 수 있으며, 이 경우 클래스 내 모든 `@Public` 메서드에 적용됩니다.

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

메서드 수준 `@Auth`는 해당 메서드에 대해 클래스 수준 설정을 **재정의**합니다(더 세밀한 제어가 필요하면 `AuthConfig`의 `inherit` / `override` 플래그를 사용하십시오). 특정 메서드에서 익명 액세스를 허용하려면 `@Auth({ allowAnonymous: true })`를 선언하십시오.

> 클래스 수준에서 이처럼 결합되는 데코레이터는 `@Auth`가 유일합니다. `@RateLimit`, `@Cache` 및 `@Public`의 다른 옵션들은 메서드 수준에서만 사용할 수 있습니다.

## 안티패턴 {#anti-patterns}

- **변경 가능한 서비스 상태.** 싱글톤 서비스는 호출 간에 공유됩니다. `this`에 저장된 상태는 공유 상태가 되며, 그에 따른 모든 동시성 위험을 수반합니다. 서비스 인스턴스 상태는 참조(데이터베이스, 캐시, 설정)만 유지하고, 호출별 상태는 메서드 지역 변수나 `Request` 범위 컨텍스트에 두십시오.
- **비공개 메서드에 `@Public` 데코레이터 적용.** private 메서드는 외부에서 호출하도록 의도된 것이 아닙니다. 공개 메서드가 필요하다면 이름을 변경하고 계약의 일부로 만드십시오.
- **하나의 클래스에 서비스 식별자 혼용.** "UsersService"와 "AdminService"가 헬퍼를 공유하더라도 두 개의 클래스로 분리해야 합니다. 와이어 계약은 클래스 단위로 정의됩니다.
- **버전 생략.** `@Service('users')`는 버전을 **비워 둡니다**(정규화된 이름이 `users@1.0.0`이 아니라 `users`가 됩니다). 유효한 식별자이기는 하지만, 클라이언트가 버전을 고정하지 않고 `'users'`를 해석하게 됩니다. 항상 명시적인 버전을 작성하십시오.
