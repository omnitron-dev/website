---
sidebar_position: 1
id: "ko/community/contributing"
slug: "/ko/docs/community/contributing"
title: "기여하기"
description: "소스 또는 문서 리포지토리를 설정하고 특정 변경 사항을 검증합니다."
locale: "ko"
canonicalId: "community/contributing"
canonicalSha256: "7caf111c4e182054"
---

# 기여하기 {#contributing}

Omnitron은 두 개의 공개 리포지토리를 유지 관리합니다.

| 리포지토리 | 내용 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 런타임, 패키지, 슈퍼바이저, CLI 및 웹 콘솔 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 이 문서 사이트 |

각 리포지토리에는 고유한 패키지 매니페스트와 락파일(lockfile)이 있습니다. 위치는 각각 독립적으로 선택할 수 있습니다. 문서 소스 검사는 별도로 확보한 Omni 체크아웃 경로를 명시적 인수로 전달받으며, 웹사이트가 상위 디렉터리에서 이를 자동으로 탐색하지 않습니다. 아래의 예시 절대 경로는 사용자 본인의 경로로 바꾸어 사용하세요.

## 런타임 작업하기 {#work-on-the-runtime}

빌드하려는 패키지에 맞는 [런타임 요구 사항](../getting-started/installation.md#prerequisites)과 워크스페이스 `package.json`에 선언된 pnpm 버전을 사용하세요.
외부 서비스를 사용하는 테스트에는 Docker가 필요합니다. 설치하기 전에 [패키지 접근 권한을 확인](../getting-started/package-registry.md#access)하세요. 이 프로젝트는 플랫폼 패키지와 서드파티 의존성을 Omnitron 레지스트리를 통해 라우팅합니다. 일반 설치에는 계정이 필요하지 않습니다.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

광범위한 워크스페이스 검사를 실행하기 전에 관련 패키지 검사를 먼저 실행하세요.

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron의 `pnpm -F @omnitron-dev/omnitron typecheck`는 Node.js 구현과 모든 서버 테스트를 검사합니다. `typecheck:tests`는 후자의 검사만 단독으로 실행합니다. 서버 픽스처(fixture)는 Vitest가 사용하는 모듈 해석 방식과 함께 백엔드의 엄격한(strict) 설정을 그대로 유지합니다. `pnpm -F @omnitron/console typecheck`는 동일한 Prism 및 브라우저 계약을 기준으로 브라우저 구현과 모든 Console 테스트를 검사합니다. 이러한 명령은 워크스페이스 CI 타입 체크 작업에서 실행됩니다.
성공적으로 실행되는 테스트는 현재 공개 타입(public type)도 충족해야 합니다. 오래된 픽스처 필드나 누락된 근거를 타입 단언(cast) 뒤에 숨기지 마세요.

다음과 같이 테스트 경로를 pnpm 스크립트에 직접 전달할 수 있습니다.

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

루트의 `pnpm test`는 워크스페이스 테스트 스위트를 실행합니다. `pnpm test:ci`는 전용 Compose 프로젝트를 시작하여 해당 스위트를 실행한 뒤, 성공 또는 실패 여부와 관계없이 테스트 리소스를 제거합니다. CI는 집중 릴리스 및 보안 게이트에 더해 전체 스위트를 실행하므로, 특정 게이트를 통과했다고 해서 전체 실행을 대체할 수 없습니다. 로컬에서 테스트를 반복 실행할 때는 대신 `pnpm test:up`과 `pnpm test:down`을 사용하세요. Redis 기반 스위트는 CI에서도 실제 테스트 인프라를 사용합니다. `USE_MOCK_REDIS=true`는 명시적인 단위 테스트 전용 모드이며, Redis를 사용할 수 없다고 해서 자동으로 선택되지 않습니다. 단위 테스트, 통합 테스트 및 크로스 런타임 테스트 간의 차이점은 [테스트](../testing/index.md) 문서를 참고하세요.

## 의존성 함께 업데이트하기 {#update-dependencies-together}

격리된 체크아웃에서 매니페스트와 락파일을 업데이트하고 빌드 및 테스트를 완료한 뒤에 실행 중인 배포를 변경하세요. `package.json`에 고정된 패키지 매니저 버전을 사용하세요. 이전 버전의 pnpm은 pnpm 12에서 생성된 모든 락파일을 읽지 못할 수 있습니다.
워크스페이스는 `pnpm-workspace.yaml`에 해석 규칙, 패치 및 명시적인 라이프사이클 스크립트 권한을 유지합니다.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

메이저 버전 마이그레이션과 피어(peer) 의존성 범위를 검토하세요. 메이저 버전을 넘나드는 전이적(transitive) 보안 오버라이드에는 실제 이를 소비하는 API와의 호환성 검사가 필요합니다. 해석 결과만 변경한다고 해서 호환성이 보장되지는 않습니다. 패키지 매니저의 공급망(supply-chain) 검사를 유지하고 버전별 예외 사항을 검토하세요. 영향을 받는 런타임, 브라우저 및 CLI 경로에 대한 검사를 실행하세요.

이 워크스페이스는 `pnpm-workspace.yaml`에 선언된 호이스팅된(hoisted) pnpm 레이아웃을 사용합니다.
이를 통해 KB 추출 도구 체인을 위한 표준 `bundledDependencies` 아카이브를 활성화하여, 테스트된 락파일에서 `ts-morph`와 그 의존성 트리를 함께 패키징합니다. 덕분에 수정된 glob 구현이 배포 패키지에 유지됩니다. 소비자(consumer)는 자체 설치 레이아웃을 자유롭게 선택할 수 있으며 Omnitron의 워크스페이스 오버라이드가 필요하지 않습니다. 워크스페이스 레이아웃을 변경할 때는 `pnpm install --frozen-lockfile`로 다시 설치하세요. 로컬 패키지 매니저 설정이 추적된 레이아웃을 재정의해서는 안 됩니다.

워크스페이스는 네이티브 TypeScript 7 컴파일러를 `@typescript/native`로 설치하고, 현재 호환 가능한 Compiler API를 `@typescript/typescript6` npm 별칭(alias)을 통해 `typescript`로 설치합니다. `tsc`는 네이티브 컴파일러를 사용하며, ESLint 및 API 기반 도구는 호환성 패키지를 사용합니다. 두 패키지 모두 개발 도구일 뿐 애플리케이션의 런타임 요구 사항은 아닙니다.

`pnpm check:packages`는 모든 공개 워크스페이스를 패키징하고 선언된 모든 export, 타입 및 명령 진입점이 아카이브에 존재하는지 검증합니다. CI는 빌드 후 이 명령을 실행합니다. 세 개의 독립적인 설치 환경에서 아카이브를 테스트하려면 `--install-consumer /absolute/new/directory`를 추가하세요. CLI 런타임과 Lumen은 각각 일반 `npm install`을 사용하며, 전체 SDK는 새 락파일에서 `npm ci`로 설치됩니다.
각 설치 환경은 아카이브를 검증하고 프로덕션 의존성을 감사(audit)합니다.
릴리스 준비에는 해당 감사와 TypeScript 추출 및 SQLite 저널 쓰기/읽기를 포함한 공개 런타임 검사가 필수입니다. 감사를 수행할 수 없거나 취약점이 보고되면 준비 단계가 실패하며, 워크스페이스 감사가 깨끗하더라도 이 소비자 검사를 대체할 수 없습니다.

라이브러리가 개발 의존성을 내장하는 경우, 해당 정확한 패키지 이름을 `package.json#tsup.noExternal`에 나열하고 tsup 빌드에서 해당 목록을 사용하세요. 소스 검사는 이러한 빌드 입력을 허용하지만, 아카이브 검사는 소비자 머신에서 해당 패키지를 여전히 필요로 하게 되는 JavaScript import 또는 타입 선언을 거부합니다.

Netron React는 ESM 및 CommonJS 선언을 모두 제공합니다. 테스트 패키지는 CommonJS 진입 조건에 대해 Node.js 22.12+의 네이티브 `require(esm)` 지원을 사용합니다. 동일한 패키지 아티팩트를 기준으로 소비자 애플리케이션을 검증하고, 애플리케이션당 Titan이 단일 인스턴스로 해석되는지 확인하세요. 롤백을 위해 이전 락파일, 아티팩트 및 상태 스냅샷을 보존하세요. 이전 런타임을 고정하는 불변(immutable) 실험에는 업그레이드된 환경을 위한 별도 등록이 필요합니다. 기록된 해시를 교체하면 기존 실험을 재현하는 것이 아니라 실험 자체를 변경하게 됩니다.

Omnitron 워크스페이스는 루트 매니페스트에 Xec 버전을 고정합니다. 패키지 매니페스트와 커밋된 락파일은 각 의존성과 그 무결성을 식별합니다. 워크스페이스 구성은 오버라이드와 패치를 선언합니다. 이전 빌드를 재현할 때는 `vendor/` 아래에 기록된 아카이브를 포함해 태그가 지정된 릴리스를 확인하세요. 이러한 입력을 업데이트할 때는 의존성 및 패키지 소비자 검사를 실행하고, Omnitron에 두 번째 SSH 전송 계층을 추가하지 마세요.

Omnitron 0.4.13부터 백업 복구에는 Xec Core 0.13.2 실행 소유권(execution-ownership) 계약이 필요합니다. 릴리스 준비 단계에서는 버전을 변경하거나 빌드를 시작하기 전에 선언된 애플리케이션 의존성과 설치된 패키지를 모두 확인합니다. 로컬 격리 빌드에서도 frozen install 이후 해당 검사를 반복합니다.
해당 계약을 업데이트할 때는 준비 단계 전에 필요한 Xec 패키지를 배포하고 락파일을 업데이트하세요. 계약이 누락되면 명시적으로 실패합니다. 기존에 봉인된(sealed) 아카이브는 다시 빌드하지 않고도 계속 검사하거나 배포할 수 있습니다. 리포지토리 드라이버는 여전히 고정된 공개 배포판 CLI이며, 로컬에서 빌드한 Xec 바이너리는 필수 공개 런타임 계약을 대체할 수 없습니다.

Omnitron 소스를 기반으로 개발하는 소비자는 단일 체크아웃을 가리키는 상대 `link:` 의존성을 사용할 수 있습니다. 매니페스트와 워크스페이스 오버라이드가 서로 일치하도록 유지하세요. 릴리스 빌더는 클린 Git 클론으로 해당 레이아웃을 재현하고, 모든 프레임워크 링크가 선택된 클론 내부로 해석되는지 확인합니다. pnpm 12 락파일에는 도구용 패키지와 애플리케이션 패키지에 대한 별도의 YAML 문서가 포함되어 있으며, 릴리스 도구는 이러한 문서 전반에 걸쳐 애플리케이션 임포터(importer) 그래프를 읽습니다.

## 문서 작업하기 {#work-on-the-documentation}

원하는 디렉터리에 웹사이트를 클론하세요. 배포된 렌더러로 사이트를 설치, 미리 보기 또는 빌드하는 데 Omni 체크아웃은 필요하지 않습니다.

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

개발 서버는 로컬 URL을 출력합니다. 변경 사항을 제출하기 전에 웹사이트 리포지토리 루트에서 다음 검사를 실행하세요.

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

프로덕션 빌드는 깨진 페이지 링크와 앵커를 거부합니다. `pnpm serve`를 사용하여 프로덕션 빌드에서 검색 기능을 테스트하세요. 로컬 검색 인덱스는 빌드 중에 생성됩니다.

소스 인벤토리 검사에는 추가로 `src/data/api-index.json`에 기록된 Omni 소스 리비전이 필요합니다. 문서 본문만 변경하는 경우, 다음 명령은 해당 리비전으로 별도의 소스 체크아웃을 생성합니다. 웹사이트 루트에서 이 명령을 실행하고 `OMNI_SOURCE_DIR`에 사용하지 않는 대상 경로를 지정하세요. 웹사이트와 상위 디렉터리를 공유할 필요는 없습니다.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

이러한 인벤토리 검사는 Omni 런타임을 설치하거나 빌드할 필요가 없습니다.
기존 소스 체크아웃을 사용하려면 `OMNI_SOURCE_DIR`을 해당 절대 경로로 설정하고, 웹사이트 루트에서 `pnpm check:source "$OMNI_SOURCE_DIR"`를 실행하기 전에 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`로 커밋을 확인하세요.

이러한 검사는 인벤토리, CLI 명령, 패키지 하위 경로, 기본값, 서비스 이름 및 카탈로그 커버리지를 소스와 비교합니다. 또한 해당 체크아웃의 정확한 커밋을 기준으로 생성된 API 인덱스를 검증합니다. 단, 모든 문서 예제가 실제로 실행되는지까지 보장하지는 않으므로 변경한 예제는 직접 실행해 보세요.

최신 공개 API를 문서화할 때는 `OMNI_SOURCE_DIR`을 해당 변경 사항이 포함된 깨끗한 커밋 상태의 플랫폼 체크아웃으로 설정하세요. 웹사이트 루트에서 `pnpm docs:api "$OMNI_SOURCE_DIR"`를 실행하고 가이드 변경 사항과 함께 생성된 인덱스를 검토하세요. 웹사이트를 푸시하기 전에 해당 Omni 커밋을 먼저 푸시하세요. CI는 문서를 검증하기 전에 해당 커밋을 체크아웃하며, 선언 링크도 이 커밋을 가리킵니다. 게시되지 않은 소스 리비전은 체크아웃 시 `upload-pack: not our ref` 오류로 실패하므로, 핀(pin)을 변경하지 말고 검토된 소스를 푸시한 다음 검사를 다시 실행하세요. 사이트 렌더러와 라이브 예제는 여전히 웹사이트 락파일에 있는 배포된 Lumen 및 Prism 버전을 사용합니다.

## 유용한 페이지 작성하기 {#write-a-useful-page}

결과와 사전 요구 사항을 먼저 명시하세요. 실행 가능한 예제에는 전체 파일 이름을 사용하고, 발췌문(excerpt)은 발췌문으로 명확히 표시하세요. 구성 기본값, 오류, 라이프사이클 동작 및 독자에게 영향을 미치는 다음 운영 단계를 설명하세요.

- 문장 첫 글자만 대문자로 표기(sentence case)하고, 코드 언어와 상대 링크를 명시적으로 작성하세요.
- 서드파티 참조는 실제 의존성이나 통합과 관련된 내용으로만 유지하세요.
- 중립적인 예제 이름과 예약된 예제 도메인을 사용하세요.
- 새로 클론한 체크아웃에서 해석할 수 있는 공개 소스 경로로 링크하세요.
- 제안 사항은 **Design RFC**로 표시하고 이미 출시된 API와 구분하세요.
- 독자가 문서를 찾을 수 있도록 `src/data/sidebars.json`에 페이지를 추가하세요.

## 코드 변경하기 {#change-the-code}

패키지의 기존 관례와 리포지토리 지침을 따르세요. 리팩터링 중에는 대체된 구현, 별칭 및 그 호출자를 같은 변경 사항 안에서 제거하세요. 공개 계약이 변경될 때는 공개 export, 테스트 및 문서를 함께 업데이트하고 마이그레이션 방법을 문서화하세요. 버그 수정 시에는 실패했던 동작을 검증하는 회귀 테스트를 추가하세요.

타입 전용 import(type-only import)는 명시적으로 유지하고, 상대 ESM import에는 `.js` 확장자를 사용하세요. 리포지토리의 린트(lint) 및 포매팅 구성을 따르세요.

## 변경 사항 제출하기 {#submit-a-change}

변경한 리포지토리에 초점이 명확한 풀 리퀘스트(pull request)를 여세요. 문제, 결과 동작 및 실제로 실행한 검사를 설명하세요. 코드와 매뉴얼을 함께 변경해야 하는 경우 관련 문서 PR을 링크하세요.

`fix(titan-cache): invalidate tagged entries` 또는
`docs(netron): explain HTTP startup`과 같이 설명적인 Conventional Commits 제목을 사용하세요.

## 릴리스 프로세스 {#release-process}

이 저장소는 스크립팅 엔진으로 Xec를 사용합니다. `pnpm install --frozen-lockfile`로 설치된 고정 버전의 CLI를 통해 저장소에 체크인된 레시피를 실행하세요. `pnpm release`는 `pnpm exec xec release`와 동일한 진입점입니다. 별도의 임시 퍼블리셔나 개인 셸 설정은 필요하지 않습니다.

구현 코드는 `.xec/commands/`에 위치하며 `release`, `release-build`, `check-packages`, `reproduce`, `update`가 있습니다. 이들은 옵션, 인자 및 업데이트 하위 명령을 Xec에 직접 등록하므로 별도의 보조 인자 파서나 대체 릴리스 스크립트가 존재하지 않습니다. `pnpm exec xec release --help`, `pnpm exec xec update --help` 또는 특정 하위 명령의 `--help`를 사용하세요. 알 수 없는 옵션, 불필요한 인자 및 충돌하는 릴리스 작업은 실제 동작 전에 실패 처리됩니다.

깨끗한 상태의 `main` 브랜치에서 아직 사용되지 않은 안정 버전(`VERSION`)을 선택하고, `CHANGELOG.md`의 `## [Unreleased]` 아래에 변경 사항을 기록합니다. 그런 다음 패키지 인벤토리와 릴리스 계획을 점검하세요.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

드라이 런(dry run)은 버전을 예약하지 않고 원격 태그 및 패키지의 사용 가능 여부를 확인합니다. 전체 릴리스를 진행하려면 지정된 퍼블리셔가 운영자 호스트에서 다음 명령을 실행합니다. **이 명령은 소스 코드와 태그를 푸시하고 패키지를 배포하며 GitHub 릴리스를 생성합니다.** 실행 중인 서비스에는 영향을 주지 않습니다.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship`은 GitHub에서 Linux 환경 준비를 요청하고 해당 커밋에 대한 필수 소스 CI 작업이 완료될 때까지 대기합니다. Xec는 로컬 퍼블리셔가 업로드하기 전에 봉인된 배치(batch)와 태그를 검증합니다. 최종 `complete: true` 영수증은 아카이브, 버전, Git 리비전 및 릴리스 노트 검사를 통과한 뒤에 기록됩니다. `--published`는 로컬 아카이브와 독립적으로 공개 레지스트리의 메타데이터를 GitHub 태그 및 인벤토리와 비교합니다.

### 로컬에서 준비하기 {#prepare-a-release-locally}

로컬에서 사전 준비를 별도로 진행하고 나중에 배포하려면 정확한 소스 커밋에서 시작하세요.

```sh
pnpm exec xec release <version> --prepare
```

이 명령은 동기화된 공개 버전을 커밋하고, 격리된 소스 내보내기 환경에서 패키지 아카이브를 빌드 및 검증한 뒤, 컨슈머 인수 검증(consumer acceptance)을 거쳐 로컬 주석 태그(annotated tag)를 생성합니다. 배포 시에는 이렇게 승인된 아카이브를 사용합니다. 독립 빌드 비교, CI 및 네이티브 전환/롤백은 아래에서 설명하는 별도의 런타임 적격성 검증(runtime qualification)에 해당하며, npm 배포에는 이러한 적격성 검증이나 설치 활성화가 필요하지 않습니다.

프로듀서는 런타임을 한 번만 빌드하고 동결합니다. Xec는 각 공개 패키지를 한 번만 패키징하고 정확한 소스 출처(provenance)를 추가하여 검증한 뒤, 컨슈머 인수 검증 전에 결과로 생성된 불변 배치를 보관합니다. 컨슈머 검사는 동일한 아카이브 바이트를 그대로 읽으며 대체 아카이브를 다시 패키징하지 않습니다. 이 규약에는 배포된 Xec Ops가 필요합니다. Omnitron 0.4.43의 경우 워크스페이스와 CLI는 `^0.13.10` 범위의 호환 Xec 패키지를 고정합니다. 체크인된 잠금 파일(lockfile)을 그대로 유지하세요.

인수 검증에 실패하면 동일한 깨끗한 커밋과 입력값으로 `--prepare`를 다시 실행하세요. Xec는 `producer.json`과 모든 아카이브를 검증한 뒤, 새로운 소스 전용 스냅샷에서 인수 검증을 실행합니다. 이 과정에서 검증 도구는 설치하지만 프로듀서를 다시 빌드하지는 않습니다. 최종 `release.json`은 인수 검증과 정리(cleanup)가 모두 성공한 후에만 기록됩니다. 입력이 변경되었거나 아카이브가 손상된 경우, 조용히 새 빌드를 시작하는 캐시 미스로 처리하지 않고 명시적으로 거부합니다.

런타임 적격성 검증은 승인된 첫 번째 빌드를 검증하고, 새로운 체크아웃과 고정 설치 환경에서 한 번 더 빌드를 수행합니다. 따라서 준비 단계와 런타임 적격성 검증은 총 두 번의 독립적인 클린 빌드를 사용합니다. 두 빌드 모두 빌드 캐시 읽기가 비활성화된 상태에서 동일한 커밋, Node 버전, 플랫폼, 아키텍처, 고정된 pnpm 및 빌드 정책을 사용합니다. 환경 변수는 기존 환경에 덧씌우는 대신 명시적으로 교체됩니다. 즉, 필요한 시스템/도구/캐시 설정과 공개 Vite 입력값만 선택적으로 포함되며, 데몬 권한과 주변 Turbo 자격 증명은 제외됩니다. 영수증은 자격 증명 값을 기록하지 않은 채 환경 및 구성 다이제스트, 고정된 잠금 파일, 설치된 Xec 드라이버 클로저를 바인딩합니다. `NODE_OPTIONS`로 리소스 및 진단 제한을 설정할 수는 있지만, 프로듀서에 외부 로더를 주입할 수는 없습니다. 두 프로듀서 모두 네이티브 부수 효과 캐시를 복원하지 않고 체크인된 pnpm 정책에 따라 대기 중인 의존성 빌드를 실행합니다. 봉인된 런타임, Console 및 정규화된 패키지 아카이브는 반드시 일치해야 합니다. 준비 증거가 누락되거나 변경되었거나 호환되지 않으면 적격성 검증이 중단됩니다. CI 및 네이티브 작업은 여전히 각 대상에 맞는 자체 빌드를 수행합니다. 독립 실행형 `pnpm check:reproducibility` 게이트는 준비 결과가 제공되지 않은 경우 두 번의 새로운 빌드를 수행합니다.

각 워크스페이스 빌드 내에서 `pnpm build`는 하나의 Turbo 그래프 안에서 `build`와 `build:titan`을 요청하므로, 선언된 실행 순서는 그대로 유지되면서 공유 사전 작업은 한 번만 실행됩니다. 전체 워크스페이스 테스트 작업은 해당 빌드를 완료한 후 `TURBO_FORCE=true`와 함께 `pnpm test:ci --only`를 실행합니다. 이에 따라 모든 일반 패키지 테스트는 캐시된 결과를 복원하지 않고 실행되며, 빌드 사전 작업은 이미 준비된 상태가 됩니다. 일반 개발자 명령인 `pnpm test:ci`는 여전히 사전 작업을 함께 빌드합니다. 이러한 변경으로 중복 작업이 제거되며, 전체 릴리스 소요 시간은 로컬 및 원격 실행의 완료 시간에 따라 결정됩니다.

CI 재현성 작업은 고정된 Xec 엔진을 호출하는 `pnpm check:reproducibility`를 실행하기 전에 이와 동일한 고정 워크스페이스를 설치합니다. 새로운 러너(runner)는 전역으로 설치된 Xec나 다른 작업의 빌드 출력에 의존하지 않습니다.

관리형 설치의 전환(transition)을 위해 런타임 적격성 검증을 실행하세요:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source`는 CI를 위해 해당 소스 브랜치만 정확히 푸시하며, Git 게시를 별도로 처리하는 경우에는 생략합니다. 독립 빌드 비교, CI 및 네이티브 전환/롤백은 병렬로 실행됩니다. `.xec/release-policy.mjs`가 CI 실행기와 정확한 Node 버전을 선택합니다. 이 저장소는 GitHub Actions를 사용하지만, 애플리케이션 배포 자체에는 GitHub가 필요하지 않습니다.

적격성 검증은 모든 결과를 후보 커밋, 이전 백엔드, 정책 및 빌드 Node 버전에 바인딩합니다. 구성된 모든 CI 작업과 구성된 모든 Node 버전에서의 네이티브 전환 및 롤백을 요구합니다. 이러한 검사가 통과되어야 런타임 업데이트가 허용되며, npm 인수 검증만으로는 이 요건을 충족하지 못합니다. 워크플로 디스패치 응답이 유실된 경우 저장된 의도(intent)를 통해 조정되므로, 명령을 다시 실행해도 중복 디스패치가 발생하지 않습니다. 실패한 네이티브 실행은 실패 상태로 유지됩니다. GitHub 실행을 명시적으로 재시도하기 전에 원인을 먼저 점검하세요. 적격성 검증을 재개하면 Xec가 새 시도를 감지하여 추적합니다.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

준비 증거는 `.release-artifacts/qualification/<commit>/preparation/` 아래에 보관됩니다. 런타임의 `BUILD.json`은 프로덕션(빌드) 정보를 기록하며, `PREPARATION.json`, `sdk/` 및 `sdk-inventory.json`은 Xec가 승인된 배치를 봉인한 후에만 최종 확정됩니다. `BUILD.json` 단독으로는 컨슈머 인수 검증이나 배포 권한의 근거가 될 수 없습니다. 적격성 검증 디렉터리에는 각 단계의 증거를 담은 `qualification.json`과 함께, 승인된 독립 빌드의 `QUALIFICATION.json`, 런타임 및 SDK 아카이브가 보관됩니다. 작업을 재개할 때는 완료된 단계를 다시 검증한 뒤 재사용합니다. 부분적으로만 생성된 빌드 디렉터리는 완료된 영수증으로 간주되지 않습니다. `--qualify`를 다시 실행하면 이 런타임 적격성 검증을 이어서 진행하며, 패키지를 배포하지는 않습니다.

`pnpm exec xec release <version> --status`는 빌드, 워크플로 디스패치 또는 영수증 변경 없이 승인된 npm 아카이브와 배포 영수증을 확인합니다. 이는 런타임 활성화 준비 상태가 아니라 패키지 배포 준비 상태를 보고합니다.

네이티브 CI는 실제로 테스트된 Linux 런타임을 보관합니다. Xec는 이를 다운로드하여 소스, 실행(run), 시도(attempt), 아카이브 체크섬 및 런타임 다이제스트를 검증한 뒤 Omnitron의 아카이브 검증기로 압축을 해제합니다. 외부 빌드 볼륨을 사용하려면 릴리스 체크아웃, 임시 디렉터리 및 패키지 매니저 캐시를 해당 볼륨에 배치하세요. Unix 환경에서 Xec는 `.release-artifacts`와 그 하위 버전 디렉터리가 릴리스 운영자가 소유하고 권한 모드가 `0700`인 실제 디렉터리일 것을 요구합니다. `origin`이 프로젝트 저장소를 가리키는 해당 체크아웃에서 작업을 마무리하세요.

패키지 준비 과정에서는 CLI와 Netron React를 함께 테스트하고, 전체 공개 SDK와 단독 상태의 Lumen도 검증합니다. Lumen의 SSR, MCP 및 브라우저 검사는 설치된 패키지와 그 선택적 의존성을 사용합니다. `.release-artifacts/<version>/<commit>/` 아래의 `release.json`, SHA-512 다이제스트 및 `NOTES.md`를 확인하세요.

봉인된 배치를 배포합니다:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

배포 단계에서는 승인된 아카이브 인벤토리, 정규 프로듀서 및 인수 검증 영수증, 소스 커밋, 레시피, 정책 및 의존성 잠금 파일을 검증합니다. 인수 검증이 누락되었거나 정리가 완료되지 않았거나 증거가 변경된 경우 배포가 차단됩니다. 이 단계에서는 빌드, 컨슈머 검사 또는 런타임 트리 해싱을 반복하지 않으며, 배포 프로세스는 기록된 프로듀서와 다른 Node 버전이나 환경을 사용할 수 있습니다.

봉인된 아카이브는 관리형 퍼블리셔만 업로드할 수 있습니다. GitHub 워크플로는 의존성을 익명으로 다운로드하므로 배포를 수행할 수 없습니다. 로컬 운영자는 별도로 준비된 배치인 경우에도 `main` 브랜치의 해당 리비전에 대해 성공적으로 완료된 소스 CI 푸시가 필요합니다.

### 레지스트리 접근 및 복구 {#browser-approval-for-a-package-batch}

원본 버전 커밋, 어노테이션 태그(annotated tag) 및 `.release-artifacts/` 디렉터리를 그대로 유지하세요. `pnpm exec xec release "$VERSION" --status`를 실행해 남은 작업을 확인하세요.

| 상태 | 다음 단계 |
| --- | --- |
| `waiting-for-preparation` | 동일한 커밋에서 기존 `--ship --managed-registry`를 다시 실행해 기록된 GitHub 요청을 찾으세요. |
| `awaiting-acceptance` | 로컬 준비를 위해 `--prepare`를 다시 실행하세요. Xec가 봉인된 아카이브를 재사용합니다. |
| `prepared` | `--finish --managed-registry`를 사용하세요. Xec가 태그를 푸시하기 전에 전체 배치를 확인합니다. |
| `partial-publication` | 원본 업로드 영수증을 확인하세요. 불확실한 부분을 해소한 후 정확한 원격 태그와 함께 `--resume --managed-registry`를 사용하세요. |
| `registry-receipts-complete` | `--published`를 검증하세요. GitHub 릴리스가 누락된 경우 별도로 복구하세요. |

결과가 불확실한 업로드도 이미 성공했을 수 있습니다. 계속하기 전에 레지스트리 운영자에게 저장된 버전을 확인하세요. 저널은 그대로 유지해야 합니다. 테스트 목적으로 두 번째 업로드를 시도하는 것은 안전하지 않습니다.

누락된 GitHub 릴리스를 복구하려면 `CHECKOUT`을 원본 아카이브, 노트 및 영수증이 포함된 원본 태그의 클린 체크아웃 루트로 설정하세요. 현재 드라이버는 태그와 다운로드된 아카이브를 검증하고 GitHub 릴리스를 생성할 수 있습니다. 단, 패키지를 업로드하거나 기존 릴리스를 변경할 수는 없습니다.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 제출되지 않은 초안 수정 {#correct-an-unsubmitted-draft}

로컬 준비 이후 검증(qualification) 단계에서 결함이 발견되면, 원본 아카이브가 포함된 동일 저장소의 클린 체크아웃에 준비된 커밋을 보존하세요. `main`에 수정 사항을 커밋한 다음, `main`에서 `pnpm exec xec release <version> --supersede <old-checkout>`을 실행하세요. Xec는 이전의 봉인된 아티팩트를 검증하고, 배포 저널이나 원격 태그가 있는 경우 작업을 거부하며, compare-and-swap 방식으로 이전 로컬 태그를 제거하기 전에 어노테이션 객체를 `refs/release-attempts/` 아래에 보존합니다. npm 버전이나 원격 레퍼런스는 절대 변경하지 않습니다. 그런 다음 새 커밋에서 준비 과정을 다시 진행하세요. 이미 제출된 릴리스는 정확한 바이트를 그대로 이어서 재개하거나 새 버전을 사용해야 합니다.

### 관리형 컨트롤러 업데이트 {#managed-controller-updates}

Xec는 Omnitron의 기존 라이프사이클 API를 통해 업데이트를 조율합니다. 데몬이 역할 확인, 불변 런타임 핀, 작업 잠금, 진행 상태 및 롤백을 담당합니다. Xec는 SSH를 통해 서비스를 중지하거나 별도의 프로세스 소유자를 구현하지 않습니다.

검증된 체크아웃에서 선택한 등록된 원격 노드를 준비하세요:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

레시피는 보존된 네이티브 런타임을 가져오고 일치하는 변형(variant)을 스테이징한 뒤 영속적인 Omnitron 계획을 반환합니다. 이때 런타임을 활성화하지는 않습니다. 계획을 적용하기 전에 해당 계획과 영향 범위를 검토하세요:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

차단되었거나 불확실한 작업은 영수증을 유지하고 컨트롤러의 사유와 함께 0이 아닌 종료 상태를 반환합니다. 마이그레이션 비호환성 문제가 발생하면 별도의 데이터베이스 전환이 필요하며, 레시피가 해당 거부를 우회하지는 않습니다.

알려진 계획 요청을 재사용하려면 `--request-id <uuid>`를 사용하세요. 활성화 응답이 유실된 후에는 해당 ID를 검사하거나 조정(reconcile)해야 하며, 활성화를 무작정 다시 실행해서는 안 됩니다. 다른 빌더에서 이미 검증된 런타임은 `--runtime <directory>`로 제공할 수 있습니다. `--cli <executable>`은 플릿 컨트롤러 CLI를 선택합니다.

완료된 로컬 개발 배치에는 네이티브 local-sync 명령을 사용하세요:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

준비 단계에서는 감독(supervision), Console 및 정확한 로컬 스택 선택 항목에 대한 검토 결과를 반환합니다. 다이제스트를 적용하면 해당 애플리케이션이 재시작될 수 있으므로 먼저 범위와 복구 제한 사항을 검토하세요. 중단이 발생한 후에는 상태를 검사하세요. 후보가 이미 검토된 상태를 제공하고 있다면 `local-sync --review <sha256> --reconcile`을 사용하세요. 아무것도 재시작하지 않고 전체 수락 상태를 확인합니다. 필요한 경우 `local-sync --review <sha256> --rollback`으로 복원을 요청하세요. 만료된 수락 관찰 결과는 미확인 상태로 남으며 그 자체로 추가 재시작을 승인하지 않습니다. 배치 간에 검증된 빌드를 유지하려면 `OMNITRON_DEV_CACHE`를 설정하거나 `--cache-dir`을 사용하세요. 상태 조회, 조정 및 복구는 보존된 증거를 재사용하며 새 빌드를 시작하지 않습니다.

백엔드 전용 전환의 경우 아래의 개별 명령이 실행 소유자(execution owner)를 보존합니다. Xec는 허용(admission) 검사가 요구 사항을 이해할 수 있도록 봉인된 후보 자체의 Node와 CLI를 실행하므로, 이러한 로컬 확인/적용 작업에서 `--cli`로 이전 CLI를 대체할 수 없습니다:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

이 명령들은 실행 소유자를 유지합니다. 필요한 소유자, 가디언(guardian) 또는 스키마 전환은 Omnitron에 의해 보고되며 별도의 검토된 계획을 따라야 합니다. 백엔드 업데이트에 조용히 포함되는 일은 절대 없습니다. 배포 구성에서 요구하는 경우 Console 컨테이너 업데이트 역시 별도의 서비스 작업으로 수행됩니다.

CI 리허설은 루프백 레지스트리를 대상으로 실제 Xec CLI를 통해 릴리스를 실행합니다. 여기에는 부분 배포, 지연된 가시성, 다이제스트 충돌 및 정확한 Git ref 처리가 포함됩니다. 검증 테스트는 실패하거나 건너뛴 작업, 유실된 디스패치 응답, 재개된 빌드 및 불완전한 증거를 다룹니다. 업데이트 테스트는 계획 단계에서 백엔드를 활성화할 수 없으며 불확실한 활성화가 반복되지 않음을 검증합니다.

## 문제 신고 {#report-a-problem}

패키지 버전, Node.js 버전, 운영 체제, 예상 동작, 실제 관찰된 동작 및 최소 재현 사례를 포함해 [소스 이슈](https://github.com/omnitron-dev/omni/issues/new)에 등록하세요. 문서 문제는 [웹사이트 저장소](https://github.com/omnitron-dev/website/issues/new)에 신고하세요. 보안 관련 신고는 [보안 정책](./security.md)을 따르세요.

기여 내용은 프로젝트의 MIT 라이선스를 따릅니다.
