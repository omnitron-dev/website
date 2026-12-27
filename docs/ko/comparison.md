---
sidebar_position: 2
id: "ko/comparison"
slug: "/ko/docs/comparison"
title: "대안과의 비교"
description: "기존 애플리케이션의 요구 사항을 기준으로 Omnitron 아키텍처를 평가합니다."
locale: "ko"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# 대안과의 비교 {#vs-alternatives}

애플리케이션 요구 사항을 기준으로 기술 스택을 비교해 보세요. 아래의 계약들은
Omnitron 자체를 설명할 뿐, 설계의 기원이나 다른 프로젝트와의 역사적 관계를
규정하지 않습니다. 유사한 API가 파생의 근거가 되지는 않습니다.

이러한 기술에서 마이그레이션하려는 경우, 절차적인 부분은
[마이그레이션 가이드](./titan/migrations)에서 다룹니다. 이 페이지에서는
**적합성**을 다룹니다.

## 전체 구조 {#the-big-picture}

Omnitron은 명확하게 구분된 책임을 중심으로 구성되어 있습니다:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan은 프로바이더와 애플리케이션 생명주기 훅을 조합합니다. Netron은 구성된
전송 계층을 통해 서비스 메서드를 노출합니다. Omnitron은 애플리케이션 프로세스를
관리하고 운영용 API를 제공합니다. Titan 애플리케이션은 Omnitron 데몬 없이도
실행할 수 있습니다. 패키지 경계에 대한 자세한 내용은
[아키텍처](./foundations/architecture.md)를 참고하세요.

## NestJS와의 비교 {#vs-nestjs}

NestJS를 사용하는 애플리케이션을 평가할 때는 이름이 비슷한 데코레이터가 서로
호환된다고 가정하지 말고, 해당 계약을 Titan에 명시적으로 매핑해 보세요.

| 관심사 | Omnitron 계약 | 마이그레이션 점검 항목 |
| --- | --- | --- |
| 의존성 주입 | Nexus 토큰, 프로바이더 및 스코프 | 프로바이더 가시성과 요청 컨텍스트 |
| 애플리케이션 구성 | Titan 모듈 및 동적 팩토리 | 초기화 및 종료 순서 |
| 서비스 노출 | Netron 서비스 및 공개 메서드 | 클라이언트 계약, 전송 계층 및 인증 |
| 유효성 검사 | Titan 유효성 검사 데코레이터 및 스키마 | 입출력 유효성 검사 및 오류 변환 |
| 인프라 | 선택적 [Titan 모듈](./titan/modules) | 실제 옵션, 어댑터 및 연결 소유권 |
| 운영 | 선택적 Omnitron 데몬 | 프로세스 구성 및 배포 요구 사항 |

메모리 사용량이나 처리량에 대한 우위를 암시하지는 않습니다. 애플리케이션에서
실제로 사용할 의존성, 전송 계층, 프로덕션 설정을 동일하게 적용해 같은
워크로드를 측정해 보세요.

### NestJS를 선택해야 하는 경우… {#pick-nestjs-when}

기존 NestJS 애플리케이션의 현재 동작이 이미 요구 사항을 충족한다면, 이를
유지함으로써 마이그레이션을 피할 수 있습니다. 교체를 검토하기 전에 연동 요소와
운영 절차를 먼저 목록화해 보세요.

### Omnitron을 선택해야 하는 경우… {#pick-omnitron-when}

애플리케이션에 Titan의 모듈/DI 계약, Netron 서비스 모델 또는 Omnitron의
프로세스 제어가 필요할 때 평가를 진행하세요. 나머지를 마이그레이션하기 전에
대표적인 엔드포인트와 시작/종료 경로를 먼저 검증해 보시기 바랍니다.

→ 마이그레이션: [NestJS에서 전환](./titan/migrations/from-nestjs.md)

## tRPC와의 비교 {#vs-trpc}

tRPC를 사용하는 프로젝트라면 서비스 계약과 클라이언트 요구 사항을 비교해 보세요.
Netron 클라이언트는 공유 TypeScript 서비스 인터페이스를 사용하며, 전송 계층 구성,
인증, 직렬화는 애플리케이션의 명시적인 구성 요소로 유지됩니다.

| 관심사 | 평가할 Netron/Titan 경로 |
| --- | --- |
| 계약 | 공유 서비스 인터페이스 및 공개 메서드 |
| 전송 계층 | HTTP, WebSocket, TCP 및 Unix 구현체; 선택한 전송 계층에서 필요한 기능 지원 여부 확인 |
| 스트리밍 | 지원되는 스트리밍 호출 및 취소 동작 |
| 인증 | 구성된 Netron 인증 및 애플리케이션 인가 |
| React 클라이언트 | `netron-react` 프로바이더, 훅 및 쿼리 캐시 |
| 서버 구성 | 독립 실행형 Netron 또는 Titan이 관리하는 서비스 |

[Netron](./titan/netron.md) 및 [React 연동](./frontend/netron/react.md) 문서를
참고하세요. 이는 아키텍처상의 선택지일 뿐, tRPC API와의 호환성을 보장하는 것은
아닙니다.

### tRPC를 선택해야 하는 경우… {#pick-trpc-when}

기존 tRPC 애플리케이션의 경우, RPC 경계를 변경하는 것이 구체적인 요구 사항을
해결하는지 평가해 보세요. 마이그레이션 비용을 산정할 때 클라이언트 훅, 미들웨어,
오류 계약, 구독 기능을 모두 포함해야 합니다.

### Omnitron을 선택해야 하는 경우… {#pick-omnitron-when-1}

Netron의 서비스 모델이나 필요한 전송 계층이 애플리케이션에 적합할 때 평가를
진행하세요. DI와 생명주기 관리를 위해 Titan을 추가하고, 구현된 동작에 따라
인프라 모듈을 선택하면 됩니다. Omnitron 데몬은 별도의 운영상 선택 사항입니다.

## Fastify / Express / Hono와의 비교 {#vs-fastify--express--hono}

애플리케이션에 필요한 HTTP 계약을 Netron의 서비스 메서드 계약과 비교해 보세요.
경로 지향(path-oriented) API와 RPC 메서드 인터페이스는 클라이언트, 인증,
오류 처리 요구 사항이 서로 다릅니다.

Omnitron은 이러한 프로젝트 대비 처리량이나 번들 크기에서의 우위를 내세우지
않습니다. 성능에 대한 판단을 내리기 전에 동일한 라우팅, 유효성 검사, 직렬화,
연결 설정을 적용한 재현 가능한 벤치마크를 먼저 수행해 보세요.

### HTTP 서버를 선택해야 하는 경우… {#pick-the-http-server-when}

현재 HTTP 경계의 라우트와 미들웨어가 이미 필요한 계약을 구현하고 있다면 그대로
유지하세요. 경로, 상태 코드, 헤더, 본문 형식에 의존하는 외부 클라이언트도 함께
고려해야 합니다.

### Omnitron을 선택해야 하는 경우… {#pick-omnitron-when-2}

클라이언트가 타입이 지정된 RPC 메서드를 소비할 수 있는 경우 Netron 서비스 경계를
평가해 보세요. Titan은 해당 서비스의 프로바이더와 생명주기를 관리할 수 있습니다.
애플리케이션에 여전히 커스텀 HTTP 동작이 필요한 부분은 별도로 테스트하시기 바랍니다.

## PM2 / systemd / Docker Compose와의 비교 {#vs-pm2--systemd--docker-compose}

Omnitron은 프로세스 감독(supervision) 및 운영용 RPC API를 제공합니다. 구성 방식,
애플리케이션 생명주기, 접근 제어는 기존 배포 관리 도구와 비교해 평가해야 하며,
프로세스 관리 책임이 유사하다고 해서 설계 기원이 같다는 의미는 아닙니다.

실제 배포 경로에서 재시작 정책, 종료 제한 시간, 환경 변수 전달, 로그 처리,
리소스 제한, 영속성, 장애 복구를 확인하세요. 타입 정의에 옵션이 존재한다고 해서
런타임에 강제 적용된다고 보장할 수는 없습니다.

### PM2를 선택해야 하는 경우… {#pick-pm2-when}

현재 배포 환경에서 PM2를 사용 중이라면 교체하기 전에 프로세스 정의와 재시작
동작을 먼저 목록화하세요. Omnitron 배포가 애플리케이션이 의존하는 특정 운영
보장을 그대로 유지하는지 확인해야 합니다.

### systemd를 선택해야 하는 경우… {#pick-systemd-when}

systemd로 관리되는 배포 환경에서는 서비스 실행 순서, 자격 증명, 권한, 호스트 수준
정책을 고려해야 합니다. 애플리케이션 감독과 OS 서비스 관리는 공존할 수 있는 별개의
책임입니다.

### Docker Compose / k8s를 선택해야 하는 경우… {#pick-docker-compose--k8s-when}

컨테이너 기반 배포 환경에서는 컨테이너 네트워킹, 볼륨, 오케스트레이션 요구
사항을 명시적으로 유지하세요. 시작, 재시작, 종료 과정에서 Omnitron 프로세스
소유자와 컨테이너 오케스트레이터가 어떻게 상호 작용하는지 검증해야 합니다.

### Omnitron을 선택해야 하는 경우… {#pick-omnitron-when-3}

애플리케이션에 Omnitron의 등록, 프로세스 제어, 상태 점검 및 운영용 API가 필요할 때
평가를 진행하세요. 일반적인 배포 및 복구 경로를 직접 실행해 보아야 하며, 단순한
직접 RPC 호출의 성공만으로는 프로세스 감독 기능이 검증되지 않습니다.

## 일반적인 "모던 TypeScript 스택"과의 비교 {#vs-the-typical-modern-typescript-stack}

각 애플리케이션 책임을 독립적으로 매핑해 보세요:

| 책임 | 패키지 또는 애플리케이션이 직접 소유하는 통합 |
| --- | --- |
| DI 및 생명주기 | Nexus 및 Titan |
| 서비스 RPC | Netron |
| React 클라이언트 상태 | `netron-react` |
| UI 컴포넌트 | Prism |
| 데이터베이스 연동 | `titan-database`, Kysely 및 Kysera |
| JWT 검증/리소스 토큰 | `titan-auth`; 로그인/세션/OAuth 흐름은 애플리케이션 코드 필요 |
| 인프라 | 선택한 Titan 모듈 및 구성된 어댑터 |
| 프로세스 운영 | Omnitron 데몬 및 클라이언트 |

패키지를 조합한다고 해서 인증, 캐시 무효화, 헬스 체크 엔드포인트, 외부 텔레메트리
백엔드가 자동으로 연결되지는 않습니다. [모듈 맵](./titan/modules/module-map.mdx)에서
각 연동 경계를 검토하세요.

## 솔직한 트레이드오프 {#honest-tradeoffs}

이 패키지들을 사용하면 서비스 인터페이스, DI 가시성, 전송 계층 동작, 생명주기
정리 등 애플리케이션이 직접 책임져야 하는 계약이 도입됩니다. 기존 데이터베이스,
알림 제공자 또는 텔레메트리 싱크를 연결하려면 어댑터가 필요할 수 있습니다.

구현된 동작과 알려진 제약 사항은 각 모듈 페이지에서 확인하세요. 선언된 모든 옵션이
활성화되어 있다거나, 모든 백엔드가 영속성을 보장한다거나, 모든 데코레이터가
자동으로 연결된다는 포괄적인 보장은 제공되지 않습니다. 성능, 리소스 사용량,
배포 적합성은 실제 대상 애플리케이션에서의 검증을 통해 확인해야 합니다.

## 참고 문서 {#see-also}

- [마이그레이션 / NestJS에서 전환](./titan/migrations/from-nestjs.md)
- [마이그레이션 / Express에서 전환](./titan/migrations/from-express.md)
- [마이그레이션 / prom-client에서 전환](./titan/migrations/from-prom-client.md)
- [원칙](./foundations/principles.md) — 이 스택이 이러한 형태를 갖춘 이유
- [아키텍처](./foundations/architecture.md) — 계층 구성
