---
sidebar_position: 0
id: "ko/auth/index"
slug: "/ko/docs/auth"
title: "인증 및 권한 부여"
description: "구현된 접근 제어 및 토큰 API를 확인하고, 제안된 애플리케이션 권한 부여 모델을 살펴봅니다."
locale: "ko"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# 인증 및 권한 부여 {#authentication-authorisation}

:::info{title="구현 상태"}
[공유 접근 정책](./access-policy.md), Titan JWT/세션 어댑터 및 Netron 권한 부여 게이트는 구현되어 있습니다. Design RFC로 명시된 페이지는 추가적인 애플리케이션 아키텍처를 설명합니다. 현재 Omnitron 데몬은 JWT 발급, 세션 수명 주기, 그리고 `admin`, `operator`, `viewer` 역할을 제공합니다([services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)의 `OmnitronAuth` 참고). 이 문서들은 더 넓은 범위의 애플리케이션 권한 부여 설계를 설명합니다. 구현된 데몬 역할 검사는 [운영자 인증](../omnitron/auth-rbac.md)을 참고하세요.
:::

Titan/Omnitron 인증 및 권한 계층은 네 개의 레이어로 나뉩니다. 각 레이어는 독립적으로 조합할 수 있으며, 다음에 읽을 페이지는 구현하려는 작업에 따라 선택하면 됩니다.

| 수행하려는 작업                                                | 시작할 페이지                             |
|----------------------------------------------------------------|-------------------------------------------|
| 서버와 UI 간에 역할 및 권한 공유                               | [공유 접근 정책](./access-policy.md)      |
| JWT 검증 및 사용자 확인                                        | [`@titan-auth` JWT 기본 요소](../titan/modules/auth.mdx) (및 `./preset/shared-session`, `service_role` + `sessions.resolve`로 게이트되는 `SessionAuthorityService`용 `./preset/session-authority`, 범위가 지정된 S2S `ServiceTokenPolicy` 토큰용 `./preset/service-token`, 오프라인 코드/패스키 복구용 `./owner-recovery`) |
| 역할 / 권한 / 정책으로 RPC 메서드 게이트 설정                  | [`@Auth` 데코레이터 및 PolicyEngine](../titan/netron/authentication.md) |
| 권한 문자열 구성 (문법, 와일드카드, 계층 구조)                 | [권한](./permissions.md)                  |
| 역할 위에 단일 사용자에게 권한 부여                            | [사용자별 재정의](./overrides.md)         |
| 속성 기반 조건 적용 (시간 창, MFA, IP)                         | [ABAC 조건](./abac-conditions.md)         |
| 인증 컨텍스트를 `@kysera/rls` 정책에 투영                      | [RLS 브리지](./rls-bridge.md)             |
| 감사를 위해 모든 권한 부여 결정 기록                           | [감사 추적](./audit-trail.md)             |
| 클라이언트에 토큰 전달 — 쿠키 또는 베어러, 그리고 CSRF         | [토큰 발급 및 전송](./token-issuance.md)  |
| 네 개의 레이어가 함께 작동하는 방식 이해                       | [멘탈 모델](./mental-model.md)            |
| `@RequireRole(...)`에서 권한 문자열로 마이그레이션             | [마이그레이션: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 처음 연동하는 사용자를 위한 읽기 순서 {#reading-order-for-first-time-integrators}

1. **[멘탈 모델](./mental-model.md)** — 한 페이지와 하나의 다이어그램으로
   역할 / 권한 / 조건 / RLS가 어떻게 결합되는지 설명합니다.
2. **[권한](./permissions.md)** — 문법, 와일드카드,
   계층적 접두사 부여 방식을 다룹니다. 한 번 읽어 두고 계속 참고할 수 있습니다.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT 검증기와
   `@Auth` 데코레이터를 설정합니다.
4. **[ABAC 조건](./abac-conditions.md)** — 역할/권한을 넘어서는
   게이트(시간대, MFA 단계적 인증, 요청 IP, 기능 플래그)가 필요할 때 참고합니다.
5. **[RLS 브리지](./rls-bridge.md)** — 데이터베이스 레이어에서도
   게이트가 적용되어야 할 때 참고합니다.
6. **[감사 추적](./audit-trail.md)** — 사후에 권한 결정이
   왜 그렇게 내려졌는지 증명해야 할 때 참고합니다.

모든 페이지는
[`recipes/api-service`](../titan/recipes/api-service.md) 및
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md)의
실행 가능한 예제와 연결됩니다.
