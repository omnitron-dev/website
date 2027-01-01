---
sidebar_position: 1
id: "ko/titan/netron/services"
slug: "/ko/docs/titan/netron/services"
title: "서비스"
description: "@Service, @Public, 서비스 디스크립터 및 피어."
locale: "ko"
canonicalId: "titan/netron/services"
canonicalSha256: "786eb59d2b697944"
---

# 서비스 {#services}

Netron 서비스는 프레임워크가 와이어(wire) 상에서 이름이 지정되고 버전이 관리되는 식별자에 바인딩하는 TypeScript 클래스입니다.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

식별자는 `name@semver` 형식입니다. 이 둘이 합쳐져 클라이언트가 `queryInterface`에 전달하는 서비스의 *공개 ID(public identity)*를 구성합니다.

버전은 구현 세부 사항이 아니라 식별자의 일부입니다. `users@1.0.0`과 `users@2.0.0`은 동일한 앱에서 공존할 수 있고, 서로 다른 메서드 시그니처를 노출할 수 있으며, 각 버전을 지정한 클라이언트로부터 호출될 수 있는 **별개의 서비스**입니다.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **자동 노출을 위한 클래스 토큰 요구 사항:** `ServiceExposer`는 `@Service`
> 클래스를 `LocalPeer`에 바인딩할 때 `container.has(serviceClass)`를 확인합니다.
> 자동 노출되는 모든 `@Service` 클래스는 자체 클래스 토큰으로 등록하세요(예:
> `providers: [UsersServiceV1]`). 심볼 토큰으로**만** 등록된 경우
> (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), 자동 노출 대상에서
> 제외됩니다. 심볼 토큰도 함께 사용하려면 `useExisting: UsersServiceV1`로
> 별칭을 지정하세요.

이것이 API 버저닝을 수행하는 표준 방식입니다. 클라이언트는 작성 당시 대상 버전에 고정(pin)하고, 서버는 클라이언트가 마이그레이션할 때까지 여러 버전을 나란히 실행할 수 있습니다.

## `@Public()` — 명시적 노출(Opt-in) {#public--opt-in-exposure}

메서드는 기본적으로 프로세스 내부 전용(private)입니다. `@Public()`은 해당 메서드를 RPC로 호출 가능하도록 표시합니다.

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

이는 *의도적인* 안전장치입니다. 많은 프레임워크가 모든 public 메서드를 자동으로 노출하지만, Netron은 그렇지 않습니다. 프로세스 내부에서는 문제없어 보이는 메서드라도 외부에 노출되면 위험할 수 있기 때문입니다(내부 전용 작업, 유효성 검사를 우회하는 헬퍼 메서드, 지원 중단된 라우트 등). `@Public()`은 메서드마다 명시적인 결정을 요구합니다.

## 서비스 디스크립터 {#service-descriptors}

`@Service` 클래스를 등록하면 Netron은 `reflect-metadata`의 디자인 타입(design types)으로부터 생성된 레코드인 *서비스 메타데이터*를 추출합니다:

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

(리플렉션은 전체 스키마가 아니라 `Promise`, `String`, `Object` 같은 런타임 *타입 이름*만 기록합니다. 제네릭 타입 인자는 소거됩니다.)

`queryInterface<T>()`는 바로 이 메타데이터를 기준으로 해석됩니다. 제네릭 `<T>`는 클라이언트 측에서 제공하는 TypeScript 인터페이스이며, 와이어를 통해서는 위의 메타데이터가 전달됩니다.

디스크립터 메타데이터는 `@Service` 데코레이터에 의해 (`reflect-metadata`를 통해) 클래스에 기록되며, 서비스가 노출될 때 다시 읽힙니다. 로컬 피어는 실행 중인 `Netron` 인스턴스를 통해 접근할 수 있습니다:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 공유 타입 계약 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

양쪽에서 문자열 이름과 클라이언트 측 제네릭을 반복해서 작성하는 대신, `@omnitron-dev/netron-protocol`을 사용하여 계약(contract) 패키지에 하나의 공유 `ServiceDescriptor`를 정의하고, 이를 서버의 `@Service(...)`와 브라우저 및 React 클라이언트의 `client.service(...)` / `client.invoke(...)`에 전달하세요:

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

모든 `@Public()` 핸들러 내부에서는 별도의 매개변수 데코레이터를 만들지 않고도 `@omnitron-dev/titan/netron`의 `getCurrentInvocationContext()`를 호출하여 현재 활성화된 `serviceName`, `methodName`, `requestId`, `peerId`, `transport` 및 검증된 `auth` 컨텍스트를 확인할 수 있습니다.

Omnitron 콘솔도 operator 서비스를 통해 동일한 메타데이터를 노출합니다.

## 서비스 버전 선택 {#selecting-a-service-version}

HTTP와 영구(persistent) Netron 전송 계층은 이름을 동일하게 해석합니다. 호출자가 `orders`를 요청할 때, `orders`처럼 버전이 없는 정확한 게시(publication)가 존재하면 `orders@2.0.0`보다 우선합니다. 버전이 없는 게시가 없다면, 버전이 지정되지 않은 요청은 유효한 가장 높은 시맨틱 버전을 선택합니다. `orders@1.0.0`에 대한 명시적 요청은 정확히 해당 게시를 필요로 하며, 다른 버전으로 폴백하지 않습니다. 등록 순서는 이 결정에 영향을 주지 않습니다. 하나의 게시를 제거하더라도 다른 버전은 계속 사용할 수 있습니다. 애플리케이션이 특정 와이어 계약에 의존할 때는 명시적인 버전을 사용하세요.

## 피어(Peers) {#peers}

Netron의 런타임 모델에는 두 가지 피어 타입이 있습니다:

- **`LocalPeer`** — 현재 프로세스를 나타냅니다. 등록된 서비스 집합을 소유하며, `Application`당 하나씩 존재합니다.
- **`RemotePeer`** — 다른 프로세스에 대한 프록시입니다. 프록시에서의 호출은 RPC 패킷으로 마샬링됩니다.

애플리케이션의 `LocalPeer`는 `app.netron?.getLocalPeer()`를 통해 접근할 수 있습니다. 프레임워크가 대신 서비스를 연결해 주므로 직접 상호작용할 일은 드뭅니다.

`RemotePeer`는 클라이언트 측 뷰입니다. `netron.connect(address)`가 이를 반환하며, `queryInterface<T>('name@version')`를 통해 타입이 지정된 프록시를 얻을 수 있습니다.

## 로컬 호출과 원격 호출 — 동일한 코드 {#local-vs-remote-calls--the-same-code}

동일 프로세스 내의 서비스는 RPC를 거치지 않고 일반 메서드처럼 호출할 수 있습니다:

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

프레임워크는 `users`가 로컬 프로바이더임을 감지하여 호출을 직접 라우팅합니다. 직렬화도, 전송 계층도, 미들웨어도 거치지 않습니다. 프로세스 외부에서 동일한 코드를 실행하면 와이어를 통해 전달됩니다.

즉, **어디에서 호출되는지와 무관하게 동일한 방식으로 서비스를 작성할 수 있습니다**. 와이어 전송과 로컬 호출 간의 최적화는 투명하게 처리됩니다.

## 하나의 클래스에 여러 서비스? 불가능합니다. {#multiple-services-per-class-no}

하나의 클래스 = 하나의 서비스 = 하나의 식별자입니다. 한 클래스에 서로 다른 서비스에 속하는 메서드가 있다면 두 개의 클래스로 분리하세요.

이는 의도된 설계입니다. 관련 없는 메서드들을 하나의 서비스에 묶어 두면 와이어 계약의 일관성이 떨어지고 버저닝이 복잡해집니다.

## 서비스 수준 vs 메서드 수준 인가 {#service-level-decorators}

`@Service`는 임포트 시점에 클래스를 인스턴스화하지 않고도 프로토타입 메타데이터(`netron:public-fields`)에서 `@Public()` 인스턴스 필드를 탐색하며, 서브클래스는 부모 클래스를 변경하지 않고 필드 메타데이터를 상속하고 오버라이드할 수 있습니다. 핵심 Netron 와이어 태스크(`CORE_TASK_*`)는 명시적 와이어 이름(`TaskManager.addTask(fn, wireName)`)으로 등록되므로, 코드 난독화(minification)로 인해 라우팅이 깨지지 않습니다.

`v0.4.46`에서 `@Auth(...)`는 **메서드 수준 전용 데코레이터**입니다. 클래스 선언에서는 컴파일되지 않으며, Netron의 메서드 인가 처리기(authorizer)는 클래스 수준의 `@Auth` 메타데이터(또는 `AuthConfig.inherit` / `override`)를 읽지 않습니다. 노출된 각 `@Public()` 메서드에 `@Auth(...)`(또는 `@Public({ auth: ... })`)를 선언하세요:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

모든 메서드에 적용되는 서비스 전반의 기본 규칙이 필요한 경우(선택적으로 `methodACL.__override`를 통해 메서드별 재정의 가능), `AuthorizationManager`에 서비스 ACL을 등록하고 `authDefaultDeny: true`를 활성화하여 명시적 정책이나 ACL이 누락된 메서드가 기본적으로 거부(fail-closed)되도록 설정하세요. 자세한 내용은 [인증](./authentication.md#class-level-vs-method-level)을 참조하세요.

> `@RateLimit`, `@Cache` 및 `@Public`의 옵션 역시 메서드 수준 전용입니다
> (`@omnitron-dev/titan/decorators`의 `@RateLimit` / `@Cache`는 메타데이터만
> 저장한다는 점에 유의하세요 — [RPC 미들웨어](./middleware.md#per-method-policy-via-decorators)를 참조하세요).

## 안티패턴 {#anti-patterns}

- **가변 서비스 상태(Mutable service state).** 싱글톤 서비스는 여러 호출 간에
  공유됩니다. `this`에 저장된 상태는 공유 상태가 되며, 이에 따른 모든 동시성
  위험을 수반합니다. 서비스 인스턴스 상태에는 참조(데이터베이스, 캐시, 설정)만
  유지하고, 호출별 상태는 메서드 지역 변수나 `Request` 범위 컨텍스트에 두세요.
- **private 메서드에 `@Public` 데코레이터 사용.** private 메서드는
  외부에서 호출되도록 설계되지 않았습니다. 공개 메서드가 필요하다면 이름을
  변경하고 계약의 일부로 만드세요.
- **한 클래스에 여러 서비스 ID 혼합.** "UsersService"와 "AdminService"는
  헬퍼를 공유하더라도 두 개의 클래스로 분리해야 합니다. 와이어 계약은 클래스 단위입니다.
- **버전 생략.** `@Service('users')`는 버전을 **비워 두는** 것입니다(정규화된
  이름이 `users@1.0.0`이 아니라 단순 `users`가 됩니다). 유효한 식별자이긴 하지만,
  클라이언트가 버전 고정 없이 `'users'`를 해석하게 됩니다. 항상 명시적인 버전을
  작성하세요.
