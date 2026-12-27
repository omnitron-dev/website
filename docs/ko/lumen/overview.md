---
id: "ko/lumen/overview"
slug: "/ko/docs/lumen/overview"
title: "Lumen 개요"
description: "Lumen으로 정적 문서 사이트를 빌드하고 퍼블리케이션에 필요한 패키지를 선택하는 방법을 알아봅니다."
locale: "ko"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen은 Omnitron의 문서 컴파일러이자 퍼블리싱 시스템입니다. Markdown 및 PDX 문서 코퍼스를 정적 HTML, 로컬 검색 인덱스, Markdown 미러, 그리고 에이전트가 읽을 수 있는 내보내기(export) 형식으로 변환합니다. 타입이 지정된 문서 트리와 코퍼스 그래프는 이러한 출력물을 라우트, 제목(heading), 참조 및 액세스 메타데이터와 연결합니다.

가독성 높은 페이지와 구조화된 재사용이 모두 필요한 제품 문서 사이트, 엔지니어링 지식 베이스 또는 기술 간행물에 활용할 수 있습니다. 필요한 곳에는 React 아일랜드(island)를 통해 인터랙티브 예제를 추가할 수 있습니다. 이 웹사이트 역시 Prism 컴포넌트와 함께 이러한 방식을 사용하며, 일반 문서는 인터랙티브 컨트롤이 로드되기 전에도 읽을 수 있는 상태를 유지합니다.

## 확인하려는 질문부터 시작하기 {#start-with-the-question-you-need-to-answer}

| 질문 | 다음 읽을 문서 |
| --- | --- |
| 소스 파일에서 브라우저까지 어떤 과정이 진행되나요? | [아키텍처](./architecture.md)에서 파싱, 검사, 프로젝션, 렌더링 및 활성화 과정을 살펴봅니다 |
| 어떤 부분이 바로 사용 가능하고, 어떤 부분에 애플리케이션 작업이 필요한가요? | [사용 사례](./use-cases.md)에서 정적 퍼블리싱과 인증된 서비스를 구분해 설명합니다 |
| 다른 문서 도구와 비교하면 어떤가요? | [기술 비교](./comparison.md)에서 렌더링, 작성 방식, 검색 및 운영 비용을 비교합니다 |
| 실제로 무엇과 상호작용할 수 있나요? | [쇼케이스](./showcase.md)에 동작하는 예제와 실행 경계에 대한 설명이 포함되어 있습니다 |
| 페이지는 어떻게 작성하나요? | [문서 작성법](./authoring.md)에서 디렉티브, 타입 지정 예제, 수식 및 플레이그라운드를 다룹니다 |

## 적용 경계 선택하기 {#choose-the-boundary}

| 패키지 | 역할 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 파싱, 타입 지정 노드, HTML/Markdown/Typst 변환, 구문 강조, 수식 및 다이어그램 지원 |
| `@omnitron-dev/lumen` | 코퍼스 그래프, 검증 게이트, 정적 생성 및 CLI |
| `@omnitron-dev/lumen-ui` | 문서 레이아웃, 로컬 검색 UI 및 선택적으로 활성화되는 아일랜드를 위한 공유 React 컨텍스트 |
| `@omnitron-dev/titan-lumen` | Titan 애플리케이션 내 Netron 노출 문서 서비스, 액세스 프로젝션, 리비전 인식 편집 및 HTTP MCP 어댑터 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 콘텐츠 변환 및 라우트/앵커 비교 |

Prism은 React 컴포넌트 시스템, 디자인 토큰, 연구/문서 컨트롤을 제공하며, Lumen은 문서 및 퍼블리케이션 수명 주기를 담당합니다. 두 도구는 상호 보완적인 역할을 합니다.

정적 빌드에는 Titan 서버가 필요하지 않습니다. 애플리케이션에 인증된 문서 서비스가 필요한 경우에만 Titan-Lumen을 추가하세요. 공개 정적 아티팩트는 해당 파일을 전달받은 누구나 읽을 수 있으므로, 권한이 제한된 빌드에는 그에 맞는 호스팅 경계가 필요합니다.

## 문서 사이트 빌드하기 {#build-a-document-site}

문서 하나와 설정 파일 하나로 시작해 보세요. 소스 디렉터리 구조에 따라 문서 라우트가 결정됩니다. 기본 라우트 규칙을 적용하면 `docs/intro.md`는 `/docs/intro`가 됩니다.

:::filetree{title="엔지니어링 매뉴얼"}
- `docs/` — 공개 문서 소스
  - `intro.md` — 첫 번째 페이지
- `lumen.config.ts` — 빌드 설정
:::

입력 및 출력 디렉터리를 명시적으로 지정합니다:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build`는 출력물을 발행하기 전에 유효하지 않은 라우트와 깨진 내부 링크를 거부합니다. `serve`는 기존 빌드를 미리 보며, 백엔드를 시작하거나 사이트를 배포하지는 않습니다. `dev`는 감시 중인 콘텐츠를 다시 빌드하고 로컬 미리보기를 새로 고칩니다. 빌드 설정을 변경한 후에는 다시 시작하세요.

## 코퍼스 읽기 및 재사용 {#read-and-reuse-the-corpus}

모든 공개 문서에는 Markdown 미러가 존재합니다. [이 페이지의 Markdown 버전](/ko/docs/lumen/overview.md), [에이전트 인덱스](https://omnitron.dev/llms.txt), [전체 공개 코퍼스](https://omnitron.dev/llms-full.txt)는 모두 사이트와 동일한 공개 프로젝션에서 생성됩니다.

HTML 페이지 옆에 Markdown 미러를 열어 제목들을 비교해 보세요. 에이전트 인덱스는 개별 문서로 연결되며, 전체 코퍼스는 한 번의 다운로드가 필요한 클라이언트를 위해 모든 문서를 하나로 결합해 제공합니다.

기본 정적 대상은 익명 사용자입니다. 제한된 문서와 섹션은 HTML, 검색 인덱스 또는 에이전트 내보내기가 생성되기 전에 프로젝션 단계에서 제외됩니다. 공개 콘텐츠나 클라이언트 props에 비밀 정보를 포함하지 마세요.

## 로컬 MCP 액세스 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

공식 MCP SDK는 `search_corpus`, `get_document`, `lumen_inspect_ast`를 제공합니다. 리소스 경로는 코퍼스 기준 상대 경로입니다(예: `lumen://corpus/docs/intro.md`). 로컬 엔드포인트는 익명 프로젝션만 노출하므로, 제한된 문서와 섹션은 검색, 리소스 및 AST 출력에서 제외됩니다. 또한 시작 시 누락되었거나 유효하지 않은 코퍼스는 거부합니다.

이 로컬 신뢰 경계는 프로세스를 실행한 주체가 소유합니다. 호출자가 전달한 역할(role)만으로는 액세스 권한이 부여되지 않습니다. Netron을 통한 인증된 실시간 호출에는 Titan-Lumen의 어댑터를 사용하세요. 두 어댑터는 모두 격리된 Node 전용 `lumen-ast/mcp` 계약을 공유하며, AST 루트와 브라우저 엔트리는 서버 SDK를 가져오지(import) 않습니다. 진단 메시지는 stderr로 출력되며, 트랜스포트는 개행 문자가 도착하기 전이라도 1 MiB 버퍼 제한을 초과하는 입력이 들어오면 연결을 닫습니다.

## 현재 지원 범위 {#current-boundaries}

CLI에는 정적 생성, 코퍼스 검사, 공개 내보내기, 로컬 MCP, PDF 내보내기 및 생성된 식별자 타입 기능이 구현되어 있습니다. 보다 풍부한 서비스는 별도의 통합이 필요합니다. Titan-Lumen은 애플리케이션 내부에 구성해야 하며, 에디터 컴포넌트만으로는 영속성 서비스가 자동으로 생성되지 않습니다.

로케일 메타데이터와 번역 최신성(staleness) 검사는 제공되지만, Lumen이 완전한 로케일 라우팅, 번역 관리 또는 문서 버전 관리 워크플로를 제공하는 것은 아닙니다. 현재 Pagefind 빌더는 인덱싱 입력에 설정된 기본 로케일로 레이블을 지정합니다. 다국어 검색 동작은 명시적으로 검증하시기 바랍니다. 마찬가지로 코드 펜스(code fence)는 테스트를 거친 프로그램이 아닙니다. `codeExamplesGate`는 최상위 수준의 빈 예제를 검사하며, Twoslash는 명시적으로 표시된 펜스만 분석합니다. 자세한 내용은 [검증 경계](./architecture.md#what-checks-prove)를 참고하세요.

## 참고 문서 {#continue}

- [아키텍처 및 검증](./architecture.md)
- [배포 옵션 및 사용 사례](./use-cases.md)
- [기술 비교](./comparison.md)
- [동작 예제 쇼케이스](./showcase.md)
- [작성 레퍼런스](./authoring.md)
- [이 사이트의 빌드 구성](./this-site.md)
- [공개 패키지 내보내기 명세](../reference/api-index.mdx)
