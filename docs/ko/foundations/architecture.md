---
sidebar_position: 2
id: "ko/foundations/architecture"
slug: "/ko/docs/foundations/architecture"
title: "풀스택 아키텍처"
description: "사용자가 직접 제어하는 인프라 안에서 Omnitron이 백엔드, 통신, 인터페이스, 문서화 및 운영을 결합하는 방식을 설명합니다."
locale: "ko"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# 애플리케이션에서 운영까지 아우르는 단일 플랫폼 {#one-platform-from-application-to-operation}

Omnitron은 명확한 경계를 갖춘 풀스택 플랫폼입니다. 하나의 플랫폼에서 애플리케이션을 개발하고,
클라이언트를 연결하며, 계약을 문서화하고, 프로세스를 운영할 수 있습니다. 실행 위치와
데이터 저장 위치도 직접 선택할 수 있습니다. [프라이버시와 소유권](./privacy.md)에서
왜 이러한 원칙이 설계의 출발점인지 설명합니다.

## 계층 구조 {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan은 애플리케이션 내부에서 실행되고, Omnitron은 애플리케이션을 감독(supervise)합니다.**
Netron은 두 계층 모두에서 사용되는 통신 코어이며, 각 계층에 따라 서로 다른 서비스와
권한을 가집니다. 사용자의 애플리케이션 세션이 관리 API에 대한 접근 권한을 부여하지는
않습니다. Lumen은 지식을 독립적으로 게시하므로, 정적 매뉴얼을 읽을 때 실행 중인
감독자(supervisor)가 필요하지 않습니다.

운영 다이어그램은 상주 실행(resident execution) 구조를 보여줍니다. 자세한 내용은
[노드 및 플릿 아키텍처](../omnitron/architecture.md)에서 백엔드, 오너(owner),
가디언(guardian), OS 감독 및 업데이트 경계를 설명합니다.

## 요청의 종단 간 흐름 {#a-request-end-to-end}

1. Prism 인터페이스가 직접 또는 React 바인딩을 통해 Netron 브라우저 클라이언트를 사용합니다.
2. 클라이언트가 애플리케이션에 구성된 HTTP 또는 WebSocket 엔드포인트로 서비스 호출을 전송합니다.
3. 서비스 경계는 등록된 애플리케이션 계약에 따라 호출자를 인증하고, 작업 권한을 인가하며, 입력을 검증합니다.
4. Titan이 해당 서비스와 의존성을 해결(resolve)하고, 애플리케이션 코드가 작업을 수행합니다.
5. Netron이 결과 또는 구조화된 오류를 반환합니다. React 바인딩이 인터페이스를 업데이트합니다.

공유 TypeScript 서비스 인터페이스는 호출자에게 컴파일 타임 타입을 제공합니다.
런타임 검증과 인가에는 여전히 구성된 스키마와 정책이 필요합니다. 타입만으로는
임의의 네트워크 메시지를 검증할 수 없습니다. [빠른 시작](../getting-started/quickstart.md)에서
실행 가능한 등록 및 전송(transport) 설정을 제공합니다.

관리 요청은 별도의 경로(운영자 → 백엔드 → 오너 또는 인프라 프로바이더)를 따릅니다.
이러한 경로를 분리하면 애플리케이션 권한과 인프라 권한을 독립적으로 발전시킬 수 있습니다.

## 패키지별 책임 {#where-each-package-lives-in-this-picture}

| 계층 | 패키지 | 담당 영역 |
| --- | --- | --- |
| 애플리케이션 런타임 | `@omnitron-dev/titan` | 모듈, 의존성 주입, 생명주기 및 서버 측 Netron |
| 브라우저 통신 | `@omnitron-dev/netron-browser` | 브라우저 RPC 전송(transport) 및 클라이언트 계약 |
| React 통합 | `@omnitron-dev/netron-react` | 쿼리(Query), 뮤테이션(Mutation) 및 구독(Subscription) 바인딩 |
| 인터페이스 | `@omnitron-dev/prism` | 공유 컴포넌트, 테마, 레이아웃 및 상호작용 패턴 |
| 지식 | `@omnitron-dev/lumen` 및 관련 패키지 | 문서 컴파일, 내비게이션, 로컬 검색, 인터랙티브 아일랜드(interactive islands) 및 내보내기 |
| 운영 | `@omnitron-dev/omnitron` | 프로젝트, 스택, 프로세스, 릴리스, 인프라, CLI, Console 및 MCP |
| 기능 확장 | `@omnitron-dev/titan-*` | 선택적 데이터베이스, 인증, 스케줄링, 메트릭 및 기타 모듈 |
| 공유 기본 요소 | Common, CUID, 이벤트, MessagePack 및 테스트 패키지 | 플랫폼 전반에서 사용되는 재사용 가능한 구성 요소 |

[Xec](https://xec.sh/)은 Omnitron 워크플로우에서 사용하는 실행 및 자동화 기반을 제공합니다.
Titan의 데이터베이스 통합은 데이터베이스 추상화에 [Kysera](https://kysera.dev/)를 사용합니다.
이들 관련 프로젝트는 자체 API와 릴리스 경계를 가지며, 호스팅된 Omnitron 컨트롤 플레인을
필요로 하지 않습니다.

## 횡단 계약 {#cross-cutting-concerns}

- **프라이버시:** 구성된 대상(destination)이 데이터의 이동 경로를 결정하며, 컨트롤 플레인을
  실행하는 데 벤더 애널리틱스나 클라우드 계정이 필요하지 않습니다.
- **보안:** 타입이 지정된 API, 입력 검증, 인증 및 작업 권한이 함께 작동합니다.
  사설 네트워크만으로는 인가(authorisation)가 이루어지지 않습니다.
- **신뢰성:** 생명주기 소유권, 준비 상태(readiness), 영속 상태(durable state) 및
  관측된 복구 결과는 각각 별도의 계약을 가집니다. 프로세스를 시작하는 것과 정상적인
  배포로 수락하는 것은 같지 않습니다.
- **재사용:** 클라이언트 인터페이스, 서버 모듈, 운영자 화면 및 문서는 각 계약의
  독립적인 구현을 유지관리하는 대신 동일한 플랫폼 컴포넌트를 공유합니다.

구현 위치를 찾으려면 [모노레포 맵](./monorepo.md)을 확인하고, 감독 경계를 선택하려면
[Titan vs Omnitron](./titan-vs-omnitron.md)을 참고하십시오.
