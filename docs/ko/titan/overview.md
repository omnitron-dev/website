---
sidebar_position: 1
id: "ko/titan/overview"
slug: "/ko/docs/titan/overview"
title: "Titan 프레임워크"
description: "조합 가능한 TypeScript 백엔드 프레임워크 — DI, 라이프사이클, 유효성 검증 및 전송 방식에 구애받지 않는 RPC 플레인을 제공합니다."
locale: "ko"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Titan 프레임워크 {#titan-framework}

Titan은 **백엔드 프레임워크**입니다. Node.js 애플리케이션 내부에서 실행되며
`node dist/main.js`로 바로 시작할 수 있습니다. 런타임 의존성을 설치하고
선택한 모듈에 필요한 설정과 인프라를 제공하세요. 프로덕션 배포에는
애플리케이션 자체의 준비 상태 점검(readiness), 보안, 데이터 마이그레이션 및
복구 절차도 필요합니다. 자세한 내용은
[프로덕션 준비 상태](../deployment/production-readiness.md)를 참고하세요.

> **Titan은 독자적으로 동작할 수 있습니다.** [Omnitron](../omnitron/overview.md)은
> 그 위에 선택적으로 추가하는 별도의 계층으로, 멀티 앱 플릿(fleet), 웹 콘솔,
> 선언적 인프라 프로비저닝, AI 에이전트용 MCP 서버 등에 유용합니다.
> 단일 백엔드 서비스에는 필요하지 않습니다. 정확한 경계는
> [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)을 참고하세요.

의도적으로 코어는 작고 확장 영역은 넓게 설계되어, 핵심에 집중한
애플리케이션 커널과 폭넓은 선택적 모듈 카탈로그를 제공합니다.

## Titan이란 무엇인가요 {#what-titan-is}

백엔드 프레임워크는 직접 구현해야 할 네 가지 요소를 제공합니다.

1. **구조를 선언하는 방법** — 어떤 서비스가 존재하고, 서로 어떻게 의존하며,
   언제 시작되고 중지되는지 정의합니다.
2. **서비스를 노출하는 방법** — 내장된 관측 가능성(observability)과 인증을 바탕으로
   네트워크를 통해 서비스를 제공합니다.
3. **운영하는 방법** — 설정, 로깅, 상태 점검(health), 메트릭,
   트레이스, 예약 작업을 다룹니다.
4. **복구하는 방법** — 타입이 지정된 에러, 정상 종료(graceful shutdown), 재시도,
   서킷 브레이커, 락(lock)을 제공합니다.

Titan은 의도적으로 최소화한 코어(`Application`, `Container`, `Lifecycle`)와
실제로 원하는 런타임으로 조합할 수 있는 모듈 라이브러리를 통해 이 네 가지를
모두 제공합니다.

## Titan이 아닌 것 {#what-titan-is-not}

- **"만능" 런타임이 아닙니다.** 모듈은 개별적으로 설치 가능한 워크스페이스
  패키지입니다. 그중 하나만으로도 Titan 앱을 실행할 수 있습니다.
- **무색무취의 프레임워크가 아닙니다.** Titan은 선언된 프로바이더와 명시적
  라이프사이클 소유권이라는 명확성 원칙을 강하게 따릅니다. 요청 컨텍스트는
  전송 및 인증 API가 필요로 하는 곳에서 AsyncLocalStorage를 사용합니다.
- **단순히 교체 가능한 데코레이터 API가 아닙니다.** Nexus가 Titan의 의존성
  주입을 제공하며, Titan과 Netron은 고유한 모듈, 라이프사이클 및 서비스
  계약을 정의합니다. 기존 애플리케이션을 마이그레이션할 때 이러한 경계를 확인하세요.
  [NestJS 마이그레이션 가이드](./migrations/from-nestjs.md)에서 API 매핑을 다루고 있으나,
  유사성이 설계 기원까지 같다는 의미는 아닙니다. 런타임 지원 사항은
  [호환성](../reference/compatibility.md)을 참고하세요.

## 멘탈 모델 {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Application 커널은 컨테이너, 라이프사이클 및 이벤트 버스를 소유합니다.
모듈은 컨테이너에 프로바이더를 등록합니다. 서비스는 Netron에도 자신을
등록하는 프로바이더입니다. Netron은 이러한 서비스를 다양한 전송 계층을 통해
노출합니다. 미들웨어는 모든 호출을 감쌉니다.

그것이 전부입니다. 선택적 에코시스템 모듈, 유효성 검증 데코레이터,
복원력(resilience) 헬퍼 등 그 밖의 모든 요소는 이 네 가지 기본 구성 요소 위에
구축됩니다.

## 이 섹션에서 다루는 내용 {#what-this-section-covers}

이 섹션은 Titan 자체에 대한 레퍼런스입니다. 기술적으로 밀도 있게 구성되어
있으며, [소개](../intro.md)를 읽고
[빠른 시작](../getting-started/quickstart.md)을 마쳤다고 가정합니다.

| 영역                                                          | 읽어야 할 시점                                        |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| [개념](./concepts/design-principles.md)                       | 새로운 Titan 기반 시스템을 설계하기 전                |
| [Application](./application/bootstrap.md)                     | 앱을 시작, 중지 또는 감독할 때                        |
| [모듈](./modules-system/defining-modules.md)                  | 서비스를 재사용 가능한 단위로 구성할 때               |
| [의존성 주입](./di/overview.md)                               | 객체 생성 방식을 제어해야 할 때                       |
| [데코레이터](./decorators/index.md)                           | 프레임워크가 제공하는 모든 데코레이터의 레퍼런스      |
| [유효성 검증](./validation/overview.md)                       | 입력이 신뢰 경계(trust boundary)를 넘을 때            |
| [에러](./errors/overview.md)                                  | 타입이 지정되고 분류 가능한 실패 처리가 필요할 때     |
| [Netron RPC](./netron.md)                                     | 네트워크를 통해 서비스를 노출할 때                    |
| [설정](./configuration/overview.md)                           | 런타임이 설정을 읽어야 할 때                          |
| [로깅](./logging/overview.md)                                 | 컨텍스트를 인식하는 구조화된 로그가 필요할 때         |
| [트레이싱](./tracing.md)                                      | 여러 서비스 간의 작업을 상관관계로 연결할 때          |
| [복원력](./resilience/overview.md)                            | 부분 장애에 대비해 방어할 때                          |
| [테스팅](./testing/overview.md)                               | 빠르고 결정론적인 테스트를 작성할 때                  |
| [모범 사례](./best-practices/structuring-services.md)         | 팀의 컨벤션을 통일하고 싶을 때                        |
| [모듈 카탈로그](./modules/index.mdx)                          | 공개 모듈과 해당 연동 기능                            |

## 버전 관리와 공개 경계 {#versioning-and-public-boundaries}

Titan은 아직 1.0 이전(pre-1.0) 버전입니다. 선언된 패키지 진입점을 사용하고,
버전을 고정하며, 업그레이드 시 애플리케이션이 사용하는 계약을 기준으로
검증하세요. 마이너 릴리스에서도 공개 계약이 변경될 수 있습니다. 자세한 내용은
[호환성](../reference/compatibility.md)을 참고하세요.

[API 인덱스](../reference/api-index.mdx)는 패키지 매니페스트에서 임포트 경로를,
TypeScript export에서 심볼을 도출합니다. 이러한 진입점을 통해 접근할 수 없는
소스 파일은 내부 구현 세부 사항입니다. 소스 주석(annotation)만으로는 임의의
깊은 경로 임포트(deep import)가 공식 지원되는 것이 아닙니다.

이어서 읽기: [설계 원칙](./concepts/design-principles.md).
