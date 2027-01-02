---
id: "ko/frontend/prism/cli"
slug: "/ko/docs/frontend/prism/cli"
title: "컴포넌트 CLI"
description: "내장 CLI로 Prism 컴포넌트를 초기화, 검사, 복사 및 유지 관리합니다."
locale: "ko"
canonicalId: "frontend/prism/cli"
canonicalSha256: "8ff8f914da53fd41"
---

# 컴포넌트 CLI {#component-cli}

`prism` 바이너리는 `@omnitron-dev/prism`과 함께 제공됩니다. 라이브러리와 함께 업데이트하려는 컴포넌트에는 패키지 임포트를 사용하십시오. 애플리케이션이 소스를 직접 소유하는 로컬 사본이 필요할 때는 CLI를 사용하십시오.

Prism이 설치된 프로젝트에서:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

명령어는 `init`, `add`, `remove`, `list`, `diff`, `update`, `doctor`입니다(`-v, --version`은 `PRISM_VERSION`을 출력합니다). 항목 이름은 `add`의 위치 인자이며, `component`는 중간 하위 명령어가 아닙니다. `add`, `diff`, `update`, `remove`에서 블록 이름 앞에는 `block:` 접두사를 붙입니다(예: `block:auth-forms`). `init`은 `prism.config.json`을 작성하고, `add` / `update` / `remove`는 `prism.lock.json`에 설치된 버전을 추적합니다.

## 명령어 레퍼런스 {#command-reference}

| 명령어 | 목적 | 유용한 옵션 |
| --- | --- | --- |
| `init` | `prism.config.json` 초기화 | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | 사용 가능한 항목 검사 | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | 로컬 컴포넌트/블록 파일 생성 | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | 잠금 파일 버전과 누락/추가 파일 비교 | `--cwd` |
| `update [items...]` | 버전이 변경된 설치 항목 재생성 | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | 설치된 항목 제거 | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | 프로젝트 설정 진단 | `--cwd` |

잠금 파일에 설치된 버전의 정확한 옵션을 확인하려면 `pnpm exec prism <command> --help`를 실행하십시오.

## 로컬 변경 사항 작업 {#work-with-local-changes}

`update` 또는 `remove`를 실행하기 전에 로컬 수정 사항을 커밋하거나 별도로 보존하십시오:

- **`add`**는 프로젝트에 스타터 컴포넌트/블록 파일을 생성하며, `-o, --overwrite`를 전달하지 않는 한 기존 디렉터리를 덮어쓰지 않습니다. `-i, --install` 또는 `-y, --yes`를 전달하면 선택한 항목의 npm 의존성을 자동으로 설치하므로, 생성된 소스와 함께 패키지 및 잠금 파일 변경 사항(diff)을 검토하십시오.
- **`diff`**는 `prism.lock.json`에 기록된 버전과 각 항목 디렉터리의 누락되거나 추가된 파일을 확인합니다(줄 단위 패치 diff가 아닙니다).
- **`update`**는 잠금 파일의 버전이 CLI 레지스트리와 다른 항목을 재생성합니다. `--overwrite`를 지정하지 않으면 기존 파일이 먼저 `.prism-backup/`에 복사되며, `--overwrite`를 전달하면 해당 백업 생성을 건너뜁니다.
- **`remove`**는 대상 항목 디렉터리를 무조건 삭제합니다. `v0.4.47`에서는 `--force`나 `--yes`가 없어도 사용자에게 확인을 요청하거나 로컬 편집 여부를 검사하지 **않습니다**.

## 프로그래밍 방식 사용 {#programmatic-use}

`@omnitron-dev/prism/cli`는 `createCli`, `cli`, 개별 명령어 팩토리(`initCommand`, `addCommand`, `removeCommand`, `listCommand`, `diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`, `DEFAULT_CONFIG`, `PrismConfigSchema`, 그리고 `PrismConfig` 타입을 내보냅니다. 이는 Node.js 진입점이므로 브라우저 애플리케이션의 임포트 그래프에 포함되지 않도록 하십시오.

컴포넌트 API 자체에 대해서는 [컴포넌트 카탈로그](./components.md), [블록](./blocks.md), [레이아웃](./layouts.md)을 참조하십시오. 선언된 패키지 진입점 목록은 [API 인덱스](../../reference/api-index.mdx)에서 확인할 수 있습니다.
