---
sidebar_position: 0
id: "ko/auth/index"
slug: "/ko/docs/auth"
title: "인증 및 권한 부여"
description: "구현된 접근 및 토큰 API를 확인한 뒤, 제안된 애플리케이션 권한 부여 모델을 살펴보세요."
locale: "ko"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# 인증 및 권한 부여 {#authentication-authorisation}

:::info{title="구현 상태"}
[공유 접근 정책](./access-policy.md), Titan JWT/세션 어댑터 및 Netron 권한 부여 게이트는 이미 구현되어 있습니다. Design RFC로 명시된 페이지들은 추가적인 애플리케이션 아키텍처를 설명합니다. 현재 Omnitron 데몬에는 JWT 발급, 세션 수명 주기, 그리고 `admin`, `operator`, `viewer` 역할이 포함되어 있습니다([services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)의 `OmnitronAuth` 참고). 이 문서들은 더 넓은 범위의 애플리케이션 권한 부여 설계를 다룹니다. 구현된 데몬 역할 검사는 [운영자 인증](../omnitron/auth-rbac.md)을 참고하세요.
:::

Titan/Omnitron 인증 표면은 네 개의 계층으로 나뉩니다. 각 계층은 독립적으로 조합할 수 있으므로, 수행하려는 작업에 따라 다음에 읽을 페이지를 선택하시면 됩니다.

| 하려는 작업                                                    | 여기서 시작하기                           |
|----------------------------------------------------------------|-------------------------------------------|
| 서버와 UI 간 역할 및 권한 공유 | [공유 접근 정책](./access-policy.md) |
| JWT 검증 및 사용자 확인                                        | [`@titan-auth` JWT 프리미티브](../titan/modules/auth.mdx) |
| 역할 / 권한 / 정책을 기준으로 RPC 메서드 제어                  | [`@Auth` 데코레이터 및 PolicyEngine](../titan/netron/authentication.md) |
| 권한 문자열 조합 (문법, 와일드카드, 계층 구조)                 | [권한](./permissions.md)                  |
| 역할 외에 개별 사용자에게 추가 권한 부여                       | [사용자별 재정의](./overrides.md)         |
| 속성 기반 조건 적용 (시간대, MFA, IP)                          | [ABAC 조건](./abac-conditions.md)         |
| 인증 컨텍스트를 `@kysera/rls` 정책으로 투영                    | [RLS 브리지](./rls-bridge.md)             |
| 감사를 위해 모든 권한 부여 결정 기록                           | [감사 추적](./audit-trail.md)             |
| 클라이언트에 토큰 전달 — 쿠키 또는 Bearer, 그리고 CSRF         | [토큰 발급 및 전송 방식](./token-issuance.md) |
| 네 계층이 함께 동작하는 방식 이해                              | [멘탈 모델](./mental-model.md)            |
| `@RequireRole(...)`에서 권한 문자열로 마이그레이션             | [마이그레이션: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 처음 연동하는 사용자를 위한 권장 읽기 순서 {#reading-order-for-first-time-integrators}

1. **[멘탈 모델](./mental-model.md)** — 역할, 권한, 조건, RLS가 어떻게 결합되는지 한 페이지와 하나의 다이어그램으로 설명합니다.
2. **[권한](./permissions.md)** — 문법, 와일드카드, 계층적 접두사 부여 방식을 다룹니다. 한 번 읽어 두면 계속 참고할 수 있습니다.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT 검증기와 `@Auth` 데코레이터를 설정합니다.
4. **[ABAC 조건](./abac-conditions.md)** — 역할/권한을 넘어선 제어(시간대, MFA 단계 상향 인증, 요청 IP, 기능 플래그)가 필요할 때 참고합니다.
5. **[RLS 브리지](./rls-bridge.md)** — 데이터베이스 계층에도 접근 제어를 적용해야 할 때 참고합니다.
6. **[감사 추적](./audit-trail.md)** — 사후에 특정 결정이 내려진 경위를 증명해야 할 때 참고합니다.

모든 페이지는 [`recipes/api-service`](../titan/recipes/api-service.md)와 [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md)에 있는 실행 가능한 예제로 다시 연결됩니다.
