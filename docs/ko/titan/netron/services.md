---
sidebar_position: 1
id: "ko/titan/netron/services"
slug: "/ko/docs/titan/netron/services"
title: "서비스"
description: "@Service, @Public, 서비스 디스크립터 및 피어에 대해 설명합니다."
locale: "ko"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# 서비스 {#services}

Netron 서비스는 프레임워크가 와이어상에서 이름과 버전이 지정된 식별자에 바인딩하는 TypeScript 클래스입니다.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

식별자는 `name@semver` 형식입니다. 이 둘이 합쳐져 클라이언트가 `queryInterface`에 전달하는 서비스의 *공개 식별자(public identity)*를 구성합니다.

버전은 구현 세부 사항이 아니라 식별자의 일부입니다. `users@1.0.0`과 `users@2.0.0`은 같은 앱에 공존할 수 있는 **별개의 서비스**이며, 서로 다른 메서드 시그니처를 노출하고 각 버전에 고정된(pinned) 클라이언트가 개별적으로 호출할 수 있습니다.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

이것이 API 버저닝을 수행하는 표준 방식입니다. 클라이언트는 자신이 작성된 시점의 버전에 고정하고, 서버는 클라이언트가 마이그레이션할 때까지 여러 버전을 나란히 실행할 수 있습니다.

## `@Public()` — 옵트인(opt-in) 노출 {#public--opt-in-exposure}

메서드는 기본적으로 프로세스 내부 전용(private)입니다. `@Public()`을 붙이면 해당 메서드가 RPC로 호출 가능하도록 표시됩니다.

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

이는 *의도적인* 안전장치입니다. 많은 프레임워크가 모든 public 메서드를 자동으로 노출하지만 Netron은 그렇지 않습니다. 프로세스 내부에서는 문제가 없어 보이는 메서드라도 외부에 노출되면 위험할 수 있기 때문입니다(내부 전용 작업, 유효성 검사를 우회하는 헬퍼 메서드, 지원 중단된 라우트 등). `@Public()`은 메서드마다 명시적인 결정을 요구합니다.

## 서비스 디스크립터 {#service-descriptors}

`@Service` 클래스를 등록하면 Netron은 `reflect-metadata` 디자인 타입을 기반으로 구성된 레코드인 *서비스 메타데이터*를 추출합니다.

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

(리플렉션은 전체 스키마가 아니라 런타임 *타입 이름*—예: `Promise`, `String`, `Object`—만을 기록합니다. 제네릭 타입 인자는 소거됩니다.)

이 메타데이터는 `queryInterface<T>()`가 대상을 해석할 때 참조하는 정보입니다. 제네릭 `<T>`는 클라이언트 측에서 제공하는 TypeScript 인터페이스이며, 와이어를 통해 전달되는 것은 위의 메타데이터입니다.

디스크립터 메타데이터는 `@Service` 데코레이터가(`reflect-metadata`를 통해) 클래스에 기록하며, 서비스가 노출될 때 다시 읽어 들입니다. 로컬 피어는 실행 중인 `Netron` 인스턴스를 통해 접근할 수 있습니다.

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 공유 타입 계약 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

양쪽에서 문자열 이름과 클라이언트 측 제네릭을 반복해서 작성하는 대신, `@omnitron-dev/netron-protocol`을 사용해 계약(contract) 패키지에 공유 `ServiceDescriptor`를 하나 정의하고, 서버의 `@Service(...)`와 브라우저 및 React 클라이언트의 `client.service(...)` / `client.invoke(...)`에 전달할 수 있습니다.

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

모든 `@Public()` 핸들러 내부에서는 별도의 매개변수 데코레이터를 만들지 않고도 `@omnitron-dev/titan/netron`의 `getCurrentInvocationContext()`를 호출해 활성 `serviceName`, `methodName`, `requestId`, `peerId`, `transport` 및 검증된 `auth` 컨텍스트를 조회할 수 있습니다.

Omnitron 콘솔도 operator 서비스를 통해 동일한 메타데이터를 노출합니다.

## 서비스 버전 선택 {#selecting-a-service-version}

HTTP와 영구(persistent) Netron 트랜스포트는 동일한 방식으로 이름을 해석합니다. 호출자가 `orders`를 요청하면 버전이 없는 정확한 게시물(publication)인 `orders`가 `orders@2.0.0`보다 우선합니다. 버전이 없는 게시물이 존재하지 않으면, 버전이 지정되지 않은 요청은 유효한 시맨틱 버전 중 가장 높은 버전을 선택합니다. `orders@1.0.0`과 같은 명시적 요청에는 정확히 해당 게시물이 필요하며, 다른 버전으로 폴백하지 않습니다. 등록 순서는 이 결정에 영향을 주지 않습니다. 한 게시물을 제거하더라도 다른 버전들은 계속 사용할 수 있습니다. 애플리케이션이 특정 와이어 계약에 의존하는 경우에는 명시적 버전을 사용하세요.

## 피어 {#peers}

Netron의 런타임 모델에는 두 가지 피어 타입이 있습니다.

- **`LocalPeer`** — 현재 프로세스를 나타냅니다. 등록된 서비스 집합을 소유하며, `Application`당 하나씩 존재합니다.
- **`RemotePeer`** — 다른 프로세스에 대한 프록시입니다. 이 프록시에 대한 호출은 RPC 패킷으로 마샬링됩니다.

애플리케이션의 `LocalPeer`는 `app.netron?.getLocalPeer()`를 통해 접근할 수 있습니다. 프레임워크가 대신 서비스를 연결해 주므로 직접 다룰 일은 거의 없습니다.

`RemotePeer`는 클라이언트 측 뷰입니다. `netron.connect(address)`가 이를 반환하며, `queryInterface<T>('name@version')`를 통해 타입이 지정된 프록시를 얻을 수 있습니다.

## 로컬 호출과 원격 호출 — 동일한 코드 {#local-vs-remote-calls--the-same-code}

같은 프로세스 내에 있는 서비스는 RPC 없이 일반 메서드처럼 호출할 수 있습니다.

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

프레임워크는 `users`가 로컬 프로바이더임을 감지하고 호출을 직접 라우팅합니다. 직렬화도, 트랜스포트도, 미들웨어도 거치지 않습니다. 프로세스 외부에서 동일한 코드를 호출하면 와이어를 통해 전달됩니다.

즉, **어디에서 호출되는지와 무관하게 동일한 방식으로 서비스를 작성**할 수 있습니다. 와이어 호출과 로컬 호출 간의 최적화는 코드에서 보이지 않게 처리됩니다.

## 하나의 클래스에 여러 서비스를 둘 수 있나요? 아니요. {#multiple-services-per-class-no}

하나의 클래스 = 하나의 서비스 = 하나의 식별자입니다. 클래스에 서로 다른 서비스에 속하는 메서드들이 있다면 두 개의 클래스로 분리하세요.

이는 의도된 설계입니다. 관련 없는 메서드들을 하나의 서비스로 묶으면 와이어 계약의 일관성이 떨어지고 버전 관리가 복잡해집니다.

## 서비스 수준 데코레이터 {#service-level-decorators}

메서드 수준 데코레이터 외에도 **클래스** 수준에 `@Auth`를 적용할 수 있습니다. 이 경우 해당 클래스의 모든 `@Public` 메서드에 적용됩니다.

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

메서드 수준의 `@Auth`는 해당 메서드에 대해 클래스 수준의 설정을 **재정의(override)**합니다(더 세밀한 제어가 필요하면 `AuthConfig`의 `inherit` / `override` 플래그를 사용하세요). 특정 메서드에서 익명 접근을 허용하려면 `@Auth({ allowAnonymous: true })`를 선언하면 됩니다.

> `@Auth`는 클래스 수준에서 이와 같이 결합되는 유일한 데코레이터입니다. `@RateLimit`, `@Cache`, 그리고 `@Public`의 다른 옵션들은 메서드 수준에서만 사용할 수 있습니다.

## 안티패턴 {#anti-patterns}

- **변경 가능한(mutable) 서비스 상태.** 싱글톤 서비스는 호출 간에 공유됩니다. `this`에 저장된 상태는 공유 상태가 되며, 이에 따른 모든 동시성 위험을 수반합니다. 서비스 인스턴스 상태에는 참조(데이터베이스, 캐시, 구성)만 유지하고, 호출별 상태는 메서드 지역 변수나 `Request` 범위 컨텍스트에 두어야 합니다.
- **private 메서드를 `@Public`으로 데코레이팅하기.** private 메서드는 외부에서 호출되도록 의도된 것이 아닙니다. 공개 메서드가 필요하다면 이름을 변경하고 공식 계약의 일부로 만드세요.
- **하나의 클래스에 여러 서비스 식별자 혼합하기.** "UsersService"와 "AdminService"는 헬퍼를 공유하더라도 두 개의 클래스로 분리해야 합니다. 와이어 계약은 클래스 단위로 정의됩니다.
- **버전 생략하기.** `@Service('users')`처럼 작성하면 버전이 **비어 있게** 됩니다(정규화된 이름이 `users@1.0.0`이 아니라 그냥 `users`가 됩니다). 유효한 식별자이긴 하지만 클라이언트가 버전 고정 없이 `'users'`를 해석하게 됩니다. 항상 명시적인 버전을 작성하세요.
