---
sidebar_position: 2
id: "ko/community/security"
slug: "/ko/docs/community/security"
title: "보안 정책"
description: "취약점 제보 방법, 지원 버전 및 공개 SLA 안내."
locale: "ko"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# 보안 정책 {#security-policy}

## 지원 버전 {#supported-versions}

| 버전 | 지원 여부 |
| ------- | :-------: |
| `0.x.x` (현재) | ✓ |
| `0.1.0` 이전 개발 버전 | ✗ |

안정화 릴리스가 시작되면 지원 기간은 다음과 같습니다:

- **현재 메이저 버전** — 전체 보안 패치 및 버그 수정을 지원합니다.
- **이전 메이저 버전** — 다음 메이저 버전 릴리스 후 12개월 동안 보안 패치만 지원합니다.

## 취약점 제보 {#reporting-a-vulnerability}

보안 제보 시 **공개 GitHub 이슈를 등록하지 마세요**.

이메일 제보: **security@omnitron.dev**

포함할 내용:

1. 영향을 받는 패키지 및 버전.
2. 취약점에 대한 명확한 설명.
3. 재현 단계 또는 개념 증명(PoC) 코드.
4. 영향 평가(데이터 노출, RCE, DoS 등).
5. 알려진 경우 권장 완화 조치.
6. 성함 및 소속(선택 사항 — 크레딧 표기용).

민감한 자료의 경우 첨부 파일을 공유하기 전에 초기 이메일을 통해 비공개 채널을 조율하고 수신자의 암호화 키를 확인해 주세요.

## 향후 진행 절차 {#what-happens-next}

| 일정 | 진행 내용 |
| -------- | ---------- |
| **24시간** | 제보 접수 확인 응답을 보냅니다. |
| **72시간** | 초기 분류(triage) 및 심각도 등급을 책정합니다. |
| **7일** | 취약점 확인 → 수정 개발 진행, 필요시 CVE를 할당합니다. |
| **30일** | 패치를 릴리스합니다(치명적이거나 실제 악용 사례가 있는 경우 더 빠르게 진행). |
| **+30일** | 원하실 경우 제보자 크레딧과 함께 공개합니다. |

예외적으로 심각한 문제(실제 악용, 대규모 영향 등)의 경우 일정이 단축되며, 제보자와 협력하여 더 빠른 트랙으로 대응합니다.

## 심각도 분류 {#severity-classification}

CVSS v3.1 기본 점수(Base Score)를 사용합니다:

| 점수 | 심각도 | 대응 기준 |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **치명적(Critical)** | 7일 이내 패치, 협의를 통한 공개 |
| 7.0 – 8.9  | **높음(High)** | 14일 이내 패치 |
| 4.0 – 6.9  | **보통(Medium)** | 다음 정기 릴리스에서 패치(≤ 30일) |
| 0.1 – 3.9  | **낮음(Low)** | 다음 정기 릴리스에서 패치(≤ 60일) |

## 공개 정책 {#disclosure}

수정 사항이 릴리스되면 다음과 같이 진행됩니다:

1. GitHub에 **보안 권고(security advisory)**를 게시합니다.
2. 릴리스 노트에 (할당된 경우) CVE 참조 번호와 함께 수정 내용을 명시하고 제보자의 크레딧을 표기합니다.
3. 다음 경로를 통해 사용자에게 공지합니다:
   - 문서 사이트의 릴리스 피드.
   - GitHub Security Advisories.
   - `@omnitron-dev/titan` npm 패키지 보안 권고.

## 적용 범위 {#scope}

적용 대상: [omni](https://github.com/omnitron-dev/omni) 저장소에서 배포되는 `@omnitron-dev/*` 네임스페이스의 모든 npm 패키지.

적용 제외 대상:

- omnitron.dev 문서 사이트(보안 민감 대상이 아니므로 GitHub 이슈로 제보해 주세요).
- 서드파티 플러그인 / 커뮤니티 모듈 — 해당 메인테이너에게 직접 제보해 주세요.
- 업스트림 의존성에서 발생한 문제 — 먼저 해당 프로젝트에 제보해 주시면, 다운스트림 패치를 조율하겠습니다.

## 우선 검토 영역 {#what-we-look-at-first}

가장 위험도가 높은 영역은 다음과 같습니다:

1. **인증(Auth)** — JWT 검증, 세션 처리, 토큰 바인딩, 리프레시 로테이션.
2. **RPC** — 와이어 포맷 파싱(MessagePack), 미들웨어, 라우트 인증.
3. **데이터베이스(Database)** — RLS, 쿼리 생성, 파라미터 바인딩.
4. **프로세스 감독(Process supervision)** — Omnitron 데몬 RBAC, 시크릿 저장, 자식 프로세스 격리.
5. **인프라 프로비저닝(Infrastructure provisioning)** — Docker 컨테이너 설정, 베어메탈 SSH 실행.

## 명예의 전당 {#hall-of-fame}

책임감 있게 취약점을 공개 제보해 주신 보안 연구자분들입니다(이름 공개에 동의한 분들에 한함):

*아직 없습니다 — 플랫폼이 아직 초기 단계라 목록이 비어 있습니다. 첫 번째 주인공이 되어 보세요.*

## 보안 강화 가이드 {#hardening-guidance}

모듈별 프로덕션 배포 체크리스트:
[보안 체크리스트](../titan/modules/security-checklist.mdx).

운영자 측 보안 강화:
[Omnitron 인증 및 RBAC](../omnitron/auth-rbac.md) 및
[모범 사례](../omnitron/best-practices.md).

## 과거 보안 권고 {#past-advisories}

게시된 보고서 및 영향을 받는 버전은 [프로젝트 보안 권고](https://github.com/omnitron-dev/omni/security/advisories)에서 확인하실 수 있습니다.

## 문의 {#contact}

- **취약점 제보**: security@omnitron.dev (PGP 선택 사항)
- **일반 보안 문의**: GitHub Discussions에서 논의해 주세요

플랫폼의 보안을 유지하는 데 도움을 주셔서 감사합니다.
