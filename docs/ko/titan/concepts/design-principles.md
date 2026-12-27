---
sidebar_position: 1
id: "ko/titan/concepts/design-principles"
slug: "/ko/docs/titan/concepts/design-principles"
title: "설계 원칙"
description: "Titan의 모든 API를 형성하는 7가지 엔지니어링 결정입니다."
locale: "ko"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# 설계 원칙 {#design-principles}

모든 프레임워크에는 구조를 지탱하는 핵심 결정이 몇 가지씩 있습니다. Titan에는 7가지가 있습니다. 이 결정들은 프레임워크 내부에서 타협할 수 없는 원칙으로, 프레임워크가 어떻게 설계되었는지, API가 왜 지금과 같은 형태를 띠는지, 그리고 그 위에 애플리케이션을 구축할 때 무엇이 달라지는지를 결정합니다.

## 1. 암묵적인 마법보다 명시적인 선언 {#1-explicitness-over-magic}

애플리케이션 프로바이더와 임포트는 명시적으로 등록합니다:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

일부 API는 탐색(discovery)과 관례(convention)를 함께 사용합니다. 예를 들어 스케줄러/이벤트 데코레이터는 등록된 프로바이더를 스캔하고, 모듈 탐색은 설정된 경로를 로드할 수 있으며, 특정 메서드 데코레이터는 관례적인 인스턴스 필드나 주변(ambient) 폴백을 읽습니다. 생성자 주입만이 의존성의 유일한 출처라고 가정하지 말고, 각 데코레이터의 연결(wiring) 계약을 확인하세요.

## 2. 사용하는 만큼만 비용 지불 {#2-pay-only-for-what-you-use}

Titan 모듈은 별도의 워크스페이스 패키지로 분리되어 있지만, Titan 코어는 이미 Pino, Zod, WebSocket 지원 및 기타 런타임 라이브러리에 의존하고 있습니다. Config와 Logger는 코어 모듈을 비활성화하지 않는 한 기본적으로 로드됩니다. 사용하지 않는 통합 기능은 설치 그래프에서 패키지를 제거하지 않고도 초기화를 피할 수 있습니다.

설치 비용을 파악하려면 [모듈 의존성 목록](../modules/module-map.mdx#install-footprint)과 패키지 매니페스트를 참고하세요. 패키지가 분리되어 있다는 사실만으로는 더 작은 런타임 점유율이나 독립적인 버전 호환성이 보장되지 않습니다.

## 3. 동일한 프리미티브로 시스템 운영 {#3-the-same-primitives-operate-the-system}

Omnitron은 Titan의 생명주기, DI 및 Netron RPC를 기반으로 구축됩니다. CLI와 Console은 게시된 데몬 서비스를 사용합니다. 독립 실행형 Titan 서비스에는 여전히 자체적인 연결(wiring), 인증 및 계측(instrumentation)이 필요하며, 모듈을 임포트한다고 해서 데몬의 HTTP 메트릭 서버나 오케스트레이터 브리지를 자동으로 얻는 것은 아닙니다.

헬스 RPC와 HTTP 프로브는 서로 다른 진입점입니다. 동작을 특정 모듈의 특성으로 단정 짓기 전에, 운영자가 실제로 사용하는 라우트나 서비스 메서드를 먼저 추적하세요.

## 4. 계약은 TypeScript 타입 자체 {#4-the-contract-is-a-typescript-type}

브라우저, 모바일, 서비스 간 통신, CLI 등 모든 호출자와 서버 간의 유선(wire) 계약은 **TypeScript 서비스 인터페이스 자체**입니다. 코드 생성(codegen) 단계도 없고, 동기화를 유지해야 하는 OpenAPI 명세도 없으며, protobuf 컴파일도 필요하지 않습니다.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

서버에서 시그니처가 변경되면 동일한 `tsc` 호출에서 모든 호출자의 빌드가 실패합니다. 계약 불일치(drift)는 새벽 3시의 프로덕션 장애 알림이 아니라 컴파일 오류로 드러납니다.

## 5. 오류도 값으로 다룸 {#5-errors-are-values}

실패할 수 있는 서비스 메서드는 타입이 지정된 오류(`TitanError` 및 그 하위 클래스)를 던지며, 각 오류는 HTTP 스타일의 상태 코드, 구조화된 `details` 페이로드, 그리고 안정적인 `code`를 포함합니다. 클라이언트는 동일한 페이로드를 가진 동일한 타입의 오류를 수신합니다.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

코드에서 전파되는 네이티브 `Error` 인스턴스는 `ErrorCode.INTERNAL_ERROR`(상태 코드 500)로 래핑되고, 원본 스택과 함께 서버에 기록됩니다. 클라이언트는 구조가 없는 불투명한 500 오류를 절대 보지 않습니다.

## 6. 관찰 가능한 생명주기 {#6-lifecycle-is-observable}

모든 서비스는 `onInit`, `onStart`, `onStop`, `onDestroy`를 선언할 수 있습니다. 컨테이너는 이 훅들을 **의존성 순서**대로 실행합니다. 즉, 의존성이 더 많은 서비스는 자신의 의존성보다 나중에 초기화되고 먼저 종료됩니다. 어떤 단계에서든 실패가 발생하면 타입이 지정된 오류와 함께 해당 전환이 중단됩니다. 일부 서비스만 준비되고 나머지는 준비되지 않은 "반쯤 초기화된" 상태는 존재하지 않습니다.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

종료 시에는 전역 `gracefulShutdownTimeout` 워치독과 함께 생명주기 훅을 역순으로 실행합니다. 강제 종료(hard exit)를 통해 좀비 프로세스가 남지 않도록 보장합니다.

## 7. 컨테이너가 단일 진실 공급원 {#7-the-container-is-the-single-source-of-truth}

Titan이 관리하는 모든 객체는 Nexus 컨테이너가 소유합니다. 컨테이너는 의존성을 해결하고, 스코프를 관리하며, 미들웨어를 적용하고, 생명주기 훅을 실행합니다. 이에 따른 세 가지 귀결은 다음과 같습니다:

- **전역 상태 없음.** "전역 서비스"란 컨테이너에 등록된 싱글톤 스코프 프로바이더입니다.
- **인스턴스 누수 없음.** 테스트마다 새로운 컨테이너를 인스턴스화하므로, 테스트 간에 어떤 상태도 전달되지 않습니다.
- **단일 조회 지점.** "이 앱에 무엇이 들어 있는가?"라는 질문에 대한 답은 "모듈들이 선언한 토폴로지에 따라 컨테이너가 보유한 모든 것"입니다.

## 이러한 결정이 만들어 내는 형태 {#the-shape-these-decisions-produce}

외부에서 바라본 Titan 앱은 다음과 같습니다:

- 모든 것을 소유하는 단일 `Application` 객체.
- 선언된 imports / exports / providers를 갖춘 모듈 트리.
- Netron을 통해 노출된 서비스 집합.
- 선택적 에코시스템 모듈(config, logger, db, cache 등) 집합.
- 주변(ambient) 상태가 전혀 없음.

서비스 메서드 내부에서 바라본 Titan 앱은 다음과 같습니다:

- `this`는 의존성이 생성자 주입된 서비스 인스턴스입니다.
- 메서드 매개변수는 선언한 스키마에 따라 검증됩니다.
- 트레이스 컨텍스트가 현재 비동기 스코프에 연결됩니다.
- `this.logger`로 접근할 수 있는 로거가 서비스 이름에 바인딩됩니다.
- 던져진 오류는 네트워크 상에서 타입이 지정된 응답이 됩니다.

이것이 프레임워크의 전부입니다. 세부 동작 원리는 이어서 살펴보세요.
