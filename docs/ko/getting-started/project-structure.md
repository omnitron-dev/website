---
sidebar_position: 3
id: "ko/getting-started/project-structure"
slug: "/ko/docs/getting-started/project-structure"
title: "프로젝트 구조"
description: "프로젝트 워크스페이스에서 Titan 애플리케이션, 서비스 계약, 클라이언트 및 테스트를 구성하는 방법을 안내합니다."
locale: "ko"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# 프로젝트 구조 {#project-structure}

Titan 기반 프로젝트의 참조 레이아웃입니다. Omnitron 모노레포 자체도
이 구조를 따르며, 일반 프로젝트가 동일한 규칙을 사용하기 위해 반드시 모노레포일 필요는 없습니다.

## 단일 앱 레이아웃 {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — 나머지 모듈을 가져오는 루트 모듈
  - `main.ts` — Application.create 및 시작 진입점
- `tsconfig.json`
- `package.json`
:::

## 모노레포 레이아웃 {#monorepo-layout}

다중 서비스 프로젝트의 경우 Omnitron 모노레포 구조를 따르세요.

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — HTTP/WS로 노출되는 Titan 서비스
  - `worker/` — TCP로만 노출되는 Titan 서비스
  - `web/` — React 프론트엔드 (Prism + netron-react)
- `packages/`
  - `shared-types/` — 모든 앱에서 공유하는 서비스 인터페이스
  - `shared-modules/` — 재사용 가능한 Titan 모듈
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### 서비스 타입 공유하기 {#sharing-service-types}

서버 구현과 클라이언트의 `queryInterface<T>()` 호출이 동일한 타입을 참조하도록
서비스 인터페이스는 공유 패키지에 두어야 합니다.

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

서버 클래스는 해당 계약을 구현하고, 클라이언트는 이에 맞춰
`queryInterface<UsersContract>()`의 타입 매개변수를 지정합니다.

## 구성 {#configuration}

Titan의 `ConfigModule`은 파일, 환경 변수 및 스키마 검증을 거친 오버라이드의
모든 조합에서 설정을 읽어옵니다. 일반적인 프로젝트 구성은 다음과 같습니다.

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — 모든 환경에 적용되는 기본값
  - `development.yaml` — 로컬 개발 환경 오버라이드
  - `production.yaml` — 프로덕션 환경 오버라이드
- `src/`
  - `app.module.ts` — 루트 모듈 및 구성 등록
:::

구성 소스, 검증 및 우선순위에 대해서는 [ConfigModule](../titan/modules/config.mdx)을 참조하세요.

## 규칙 {#conventions}

- **바운디드 컨텍스트(bounded context)별 모듈 구성.** 서비스, 리포지토리 및
  스키마를 계층이 아닌 도메인 단위로 묶습니다.
- **공유 패키지에 계약 배치.** 브라우저 번들에 서버 코드가 포함되지 않도록
  `*.contract.ts` 파일에는 런타임 임포트를 두지 않습니다.
- **앱당 하나의 `main.ts` 유지.** 루트 파일은 `Application.create`를 부트스트랩하며,
  임포트 시점에 부수 효과(side effect)를 일으키는 유일한 진입점이어야 합니다.
