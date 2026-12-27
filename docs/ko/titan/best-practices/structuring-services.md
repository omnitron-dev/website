---
sidebar_position: 1
id: "ko/titan/best-practices/structuring-services"
slug: "/ko/docs/titan/best-practices/structuring-services"
title: "서비스 구조화"
description: "코드베이스가 커짐에 따라 서비스의 크기를 정하고, 구성하며, 조합하는 방법입니다."
locale: "ko"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# 서비스 구조화 {#structuring-services}

서비스는 동작의 단위이고, 모듈은 조합의 단위입니다. 크기를 적절히 정하면 코드베이스가 잘 확장되지만, 그렇지 않으면 확장이 어려워집니다.

## 바운디드 컨텍스트 기준으로 서비스 크기 정하기 {#size-a-service-by-its-bounded-context}

서비스는 하나의 *바운디드 컨텍스트(bounded context)*, 즉 비즈니스 의미가 응집된 하나의 영역에 매핑되어야 합니다. 데이터베이스 테이블 하나, HTTP 엔드포인트 하나, 화면 하나가 아니라 하나의 바운디드 컨텍스트여야 합니다.

| 잘못된 크기 설정 | 더 나은 방식 |
| ------------------------------------------- | --------------------------------- |
| `UsersTableService` (테이블 하나) | `UsersService` (사용자 개념) |
| `LoginEndpointService` (라우트 하나) | `AuthService` (인증 전반) |
| `OrderListPageService` (화면 하나) | `OrdersService` (주문 전반) |

서비스가 너무 작으면 조율(coordination)용 보일러플레이트 코드가 코드베이스를 뒤덮습니다. 반대로 서비스가 너무 크면 테스트와 리팩터링이 버거워집니다.

경험칙으로 `@Public` 메서드가 5~15개 수준이면 건전합니다. 20개를 넘어가면 분리를 시작하세요.

## 애플리케이션 간 호출 {#calls-across-applications}

단일 프로세스 내에서는 서비스를 주입합니다. 여러 Titan 애플리케이션 간에는 버전이 지정된 Netron 서비스를 노출하고, Netron 클라이언트를 통해 타입이 지정된 인터페이스를 호출합니다. 서비스 메서드에는 인가 정책을 한 번만 부여하세요. 서비스는 브라우저, CLI, 서비스 호출자 모두에 대해 동일한 정책을 평가하며, 각 호출자의 인증된 신원에 따라 접근 권한을 부여합니다.

연결에 적합한 Netron 전송 계층(transport)을 사용하세요. 예를 들어 브라우저는 요청에 HTTP를, 구독에 WebSocket을 사용할 수 있습니다. Netron은 이러한 연결에서 핸드셰이크, 메서드 호출, 이벤트 프레이밍을 담당합니다. 자체 유선 프로토콜(wire protocol)을 가진 프로바이더를 통합할 때는 해당 클라이언트를 프로바이더 어댑터 안에 두고 애플리케이션 작업은 Netron을 통해 노출하세요. [Netron 전송 계층](../netron/transports.md)

## 레이어가 아닌 도메인 기준으로 서비스를 모듈로 묶기 {#group-services-into-modules-by-domain-not-by-layer}

**잘못된 방식** — 레이어 기준:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

"컨트롤러 모듈"에는 공통점이 없습니다. 단순히 레이어 이름이 같다는 이유로 서로 무관한 기능들을 함께 묶어 놓았을 뿐입니다.

**올바른 방식** — 도메인 기준:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

이제 `UsersModule`은 자체적으로 완결됩니다. 이를 리팩터링하더라도 무관한 코드를 건드리지 않습니다.

## `@Public` 메서드는 작게 유지하기 {#keep-public-methods-small}

`@Public` 메서드는 유선 계약(wire contract)입니다. 다음 역할을 수행해야 합니다:

- 타입이 지정된 입력을 받습니다(경계에서 검증됨).
- 실제 작업은 private 헬퍼에 위임합니다.
- 타입이 지정된 출력을 반환합니다.

대부분의 로직은 private 메서드나 주입된 헬퍼(리포지토리, 검증기, 계산기)에 있어야 합니다. `@Public` 메서드는 껍데기 역할을 합니다.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

`@Public` 메서드를 읽으면 유선 계약과 상위 수준 흐름을 파악할 수 있고, 세부 구현은 헬퍼가 채워줍니다.

## 가능하면 같은 프로세스 내 서비스 간 직접 호출 피하기 {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

같은 프로세스 내의 두 서비스는 DI를 통해 서로를 직접 호출할 수 있습니다. 동작 자체는 문제없지만 결합도를 감출 수 있습니다. 다음 두 가지 패턴을 우선 고려하세요:

- **공유 리포지토리.** `UsersService`와 `OrdersService`가 모두 사용자를 조회해야 한다면 둘 다 `UsersRepository`를 주입받으세요. `UsersService` 자체는 필요하지 않습니다.
- **도메인 이벤트.** `OrdersService`가 사용자 변경에 반응해야 한다면 `UsersService`를 직접 호출하기보다 `user.updated` 이벤트를 구독하세요.

이 방식은 서비스 간 직접 의존성을 줄이고, 나중에 별도 프로세스로 분리하기 쉽게 만듭니다.

## 모듈 비공개 프로바이더를 적극적으로 사용하기 {#use-module-private-providers-liberally}

`providers`에는 등록했지만 `exports`에는 포함하지 않은 프로바이더는 다른 모듈에서 보이지 않습니다. 다음과 같은 항목에 활용하세요:

- 내부 리포지토리 (`UsersRepository`).
- 검증기 (`UsersValidator`).
- 매퍼 (`UsersDtoMapper`).
- 공개 API에서는 사용하지만 외부에서는 필요하지 않은 헬퍼.

내보내는 표면(export surface)이 작을수록 결합도도 낮아집니다.

## "서비스가 서비스를 상속하는" 패턴 피하기 {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

여기에는 두 가지 문제가 있습니다:

- **숨겨진 결합.** `BaseService`의 변경이 모든 하위 클래스에 영향을 미칩니다.
- **DI 혼란.** `BaseService`에는 무엇이 주입되나요? 하위 클래스마다 같은 것이 주입되나요, 아니면 다른 것이 주입되나요?

상속 대신 조합(composition)을 사용하세요. 공유 로직을 헬퍼 서비스로 추출해 주입합니다.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## 안티패턴 {#anti-patterns}

- **갓(God) 서비스.** 모든 도메인에 걸쳐 30개의 메서드를 가진 단일 `AppService`. 언제나 분리할 수 있습니다.
- **빈약한(Anemic) 서비스.** 단 하나의 리포지토리 호출에만 위임하는 메서드 하나짜리 서비스. 인라인으로 처리하세요. 이런 서비스는 아무런 가치를 더하지 못합니다.
- **`@Public` 메서드에서의 직접 데이터베이스 접근.** 유선 계약과 스키마가 결합됩니다. 얇더라도 리포지토리를 사용하세요.
- **싱글톤 서비스의 상태 보관.** 인스턴스 상태는 모든 호출 간에 공유됩니다. `Request` 스코프 서비스로 옮기거나 데이터베이스에 저장하세요.
