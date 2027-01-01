---
sidebar_position: 1
id: "ko/titan/concepts/design-principles"
slug: "/ko/docs/titan/concepts/design-principles"
title: "설계 원칙"
description: "Titan의 모든 API를 형성하는 일곱 가지 엔지니어링 결정입니다."
locale: "ko"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# 설계 원칙 {#design-principles}

모든 프레임워크에는 구조를 지탱하는 몇 가지 핵심 결정이 있습니다. Titan에는 일곱 가지 결정이 있습니다. 이는 프레임워크 내부에서 타협할 수 없는 기준이며, 프레임워크가 설계된 방식이자 API가 현재와 같은 형태를 띠는 이유이며, 그 위에 애플리케이션을 구축할 때 달라지는 점이기도 합니다.

## 1. 암묵적 동작보다 명시성 {#1-explicitness-over-magic}

애플리케이션 프로바이더와 임포트를 명시적으로 등록합니다:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

일부 API는 탐색(discovery)과 관례도 사용합니다. 스케줄러 및 이벤트 데코레이터는 등록된 프로바이더를 스캔하고, 모듈 탐색은 설정된 경로를 로드할 수 있으며, 특정 메서드 데코레이터는 관례적인 인스턴스 필드나 주변 폴백(ambient fallback)을 읽습니다. 생성자 주입만이 의존성의 유일한 출처라고 가정하지 말고, 각 데코레이터의 연결 계약을 확인하세요.

## 2. 사용한 만큼만 비용 지불 {#2-pay-only-for-what-you-use}

Titan 모듈은 별도의 워크스페이스 패키지이지만, Titan 코어는 이미 Pino, Zod, WebSocket 지원 및 기타 런타임 라이브러리에 의존합니다. 코어 모듈을 비활성화하지 않는 한 Config와 Logger는 기본적으로 로드됩니다. 사용하지 않는 통합 기능은 설치 그래프에서 패키지를 제거하지 않더라도 초기화를 건너뛸 수 있습니다.

설치 비용을 파악하려면 [모듈 의존성 목록](../modules/module-map.mdx#install-footprint)과 패키지 매니페스트를 참고하세요. 패키지 분리만으로는 더 작은 런타임 풋프린트나 독립적인 버전 호환성이 보장되지 않습니다.

## 3. 동일한 기본 요소로 시스템 운영 {#3-the-same-primitives-operate-the-system}

Omnitron은 Titan의 생명주기, DI 및 Netron RPC를 기반으로 구축됩니다. CLI와 Console은 공개된 데몬 서비스를 사용합니다. 독립 실행형 Titan 서비스는 여전히 자체적인 연결, 인증 및 계측을 필요로 하며, 모듈을 임포트한다고 해서 데몬의 HTTP 메트릭 서버나 오케스트레이터 브리지를 자동으로 얻지는 않습니다.

Health RPC와 HTTP 프로브는 서로 다른 진입점입니다. 어떤 동작을 특정 모듈의 책임으로 돌리기 전에 운영자가 사용하는 실제 라우트나 서비스 메서드를 추적하세요.

## 4. 계약은 곧 TypeScript 타입 {#4-the-contract-is-a-typescript-type}

서버와 모든 호출자(브라우저, 모바일, 서비스 간 통신, CLI) 사이의 와이어 계약(wire contract)은 **TypeScript 서비스 인터페이스 그 자체**입니다. 코드 생성 단계가 없습니다. 동기화를 유지해야 할 OpenAPI 명세도 없습니다. protobuf 컴파일도 없습니다.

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

서버에서 시그니처가 변경되면 동일한 `tsc` 실행에서 모든 호출자의 빌드가 실패합니다. 계약 불일치(drift)는 새벽 3시의 프로덕션 장애 알림이 아니라 컴파일 오류가 됩니다.

## 5. 오류는 값으로 다룸 {#5-errors-are-values}

실패할 수 있는 서비스 메서드는 타입이 지정된 오류(`TitanError` 및 그 하위 클래스)를 던지며, 각 오류는 HTTP 스타일의 상태 코드, 구조화된 `details` 페이로드, 안정적인 `code`를 담고 있습니다. 클라이언트는 동일한 페이로드를 가진 동일한 타입의 오류를 수신합니다.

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

**HTTP** 전송 계층에서는 코드에서 전파되는 기본 `Error` 인스턴스가 `toTitanError`를 통해 `ErrorCode.INTERNAL_ERROR`(상태 `500`)로 변환되어 서버에 로그로 기록됩니다. **바이너리 Netron 전송 계층**(WebSocket, TCP, Unix)에서는 표준 `Error` 하위 클래스가 클래스 정체성과 메시지를 유지한 채 msgpack ext `126`으로 직렬화됩니다(스택 트레이스는 기본적으로 생략됩니다). 원시 `Error` 메시지가 네트워크를 넘어 전달되도록 두기보다는, 클라이언트에 노출할 오류에 대해 의도적인 메시지를 담은 명시적인 `TitanError` 인스턴스를 던지세요.

## 6. 생명주기는 관찰 가능 {#6-lifecycle-is-observable}

프로바이더는 `onInit`과 `onDestroy`(또는 `@PostConstruct` / `@PreDestroy`)를 선언하고, `@Module` 클래스는 `onStart(app)`과 `onStop(app)`을 선언합니다. Titan은 모듈의 시작과 중지를 의존성 순서 및 역의존성 순서대로 실행하며, 모듈 해체 전에 DI 프로바이더 인스턴스를 정리합니다. 시작 과정에서 실패가 발생하면 전환을 중단하고 이미 시작된 모듈을 롤백하므로 "절반만 초기화된" 실행 상태는 존재하지 않습니다.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

종료 시에는 전역 `gracefulShutdownTimeout` 워치독과 함께 생명주기 훅을 역순으로 실행합니다. 강제 종료(hard exit)를 통해 좀비 프로세스가 남지 않음을 보장합니다.

## 7. 컨테이너가 단일 진실 공급원 {#7-the-container-is-the-single-source-of-truth}

Titan이 관리하는 모든 객체는 Nexus 컨테이너가 소유합니다. 컨테이너는 의존성을 해석하고, 스코프를 관리하며, 미들웨어를 적용하고, 생명주기 훅을 호출합니다. 여기에서 세 가지 귀결이 도출됩니다:

- **전역 변수 없음.** "전역 서비스"란 컨테이너 내부의 싱글톤 스코프 프로바이더입니다.
- **인스턴스 누수 없음.** 테스트는 테스트마다 새로운 컨테이너를 인스턴스화하므로 테스트 간에 어떤 상태도 이어지지 않습니다.
- **단일 확인 지점.** "이 앱이 무엇을 포함하고 있는가?"라고 물었을 때의 답은 "모듈이 선언한 토폴로지에 따라 컨테이너가 보유하고 있는 모든 것"입니다.

## 이러한 결정이 만들어 내는 형태 {#the-shape-these-decisions-produce}

외부에서 바라본 Titan 앱의 모습은 다음과 같습니다:

- 모든 것을 소유하는 단일 `Application` 객체.
- 선언된 imports / exports / providers로 구성된 모듈 트리.
- Netron을 통해 노출되는 서비스 집합.
- 선택적 에코시스템 모듈 집합(config, logger, db, cache 등).
- 암묵적인 전역 상태(ambient state) 제로.

서비스 메서드 내부에서 바라본 Titan 앱의 모습은 다음과 같습니다:

- `this`는 의존성이 생성자 주입된 서비스 인스턴스입니다.
- `@Service` 위에 클래스 수준의 `@Contract`가 선언된 경우 입력 인자가 자동으로 검증됩니다(또는 `ValidationMiddleware`를 통해 전체 입출력 검증이 수행됩니다).
- 인그레스 미들웨어(`extractTraceparent` + `withTrace`)에 연결된 경우 `@omnitron-dev/titan/tracing`을 통해 W3C 추적 컨텍스트가 현재 비동기 스코프에 바인딩된 상태로 유지됩니다.
- 구조화된 로깅은 `LOGGER_TOKEN`(`ILogger`) 또는 `@Logger()`를 통해 주입됩니다.
- 던져진 오류는 네트워크 상의 구조화된 응답이 됩니다(모든 전송 계층에서 `TitanError`로 전달되며, HTTP에서는 일반 `Error`를 `500 INTERNAL_ERROR`로 감쌉니다).

이것이 프레임워크의 전부입니다. 세부 동작 원리는 다음 문서를 참고하세요.
