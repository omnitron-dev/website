---
id: "ko/frontend/prism/cli"
slug: "/ko/docs/frontend/prism/cli"
title: "컴포넌트 CLI"
description: "기본 제공되는 CLI를 사용하여 Prism 컴포넌트를 초기화, 검사, 복사 및 유지 관리합니다."
locale: "ko"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# 컴포넌트 CLI {#component-cli}

`prism` 바이너리는 `@omnitron-dev/prism`에 포함되어 제공됩니다. 라이브러리와 함께
업데이트하려는 컴포넌트에는 패키지 임포트를 사용하세요. 애플리케이션이 소스를 직접
소유하는 로컬 사본이 필요할 때는 CLI를 사용하세요.

Prism이 설치된 프로젝트에서 다음을 실행할 수 있습니다.

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

명령어는 `init`, `add`, `remove`, `list`, `diff`, `update`, `doctor`입니다.
컴포넌트 이름은 `add`의 인수로 전달하며, `component`는 중간 하위 명령어가 아닙니다.

## 명령어 레퍼런스 {#command-reference}

| 명령어 | 목적 | 유용한 옵션 |
| --- | --- | --- |
| `init` | 프로젝트 설정 초기화 | `--defaults`, `--yes`, `--cwd` |
| `list` | 사용 가능한 항목 검사 | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | 선택한 항목 복사 | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | 로컬 항목과 레지스트리 비교 | `--cwd` |
| `update [components...]` | 복사된 항목 업데이트 | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | 설치된 항목 제거 | `--force`, `--yes`, `--cwd` |
| `doctor` | 프로젝트 구성 진단 | `--cwd` |

잠금 파일(lockfile)에 설치된 버전의 정확한 옵션을 확인하려면
`pnpm exec prism <command> --help`를 실행하세요.

## 로컬 변경 사항 다루기 {#work-with-local-changes}

복사된 컴포넌트를 업데이트하기 전에 로컬 수정 사항을 커밋하거나 다른 방법으로 보존하세요.
먼저 `diff`를 확인하세요. `--overwrite`는 수정된 파일을 덮어쓰도록 허용하며,
`remove --force`는 설치된 항목이 수정된 경우에도 제거를 허용합니다. 이러한 플래그는
소스에 대해 명시적으로 결정을 내리는 수단입니다.

`add --install`은 선택한 항목의 npm 의존성도 함께 설치합니다.
복사된 소스와 함께 패키지 및 잠금 파일(lockfile)의 diff를 검토하세요.

## 프로그래밍 방식 사용 {#programmatic-use}

`@omnitron-dev/prism/cli`는 `createCli`, `cli`, 명령어 팩토리, `PRISM_VERSION`,
`DEFAULT_CONFIG` 및 설정 타입을 내보냅니다. 이는 Node.js 진입점이므로
브라우저 애플리케이션의 임포트 그래프에 포함되지 않도록 주의하세요.

컴포넌트 API 자체에 대해서는 [컴포넌트 카탈로그](./components.md),
[블록](./blocks.md), [레이아웃](./layouts.md)을 참고하세요.
[API 인덱스](../../reference/api-index.mdx)에는 선언된 패키지 진입점 목록이 나와 있습니다.
