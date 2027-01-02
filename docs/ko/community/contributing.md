---
sidebar_position: 1
id: "ko/community/contributing"
slug: "/ko/docs/community/contributing"
title: "기여하기"
description: "소스 또는 문서 저장소를 설정하고 변경 사항을 검증합니다."
locale: "ko"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# 기여하기 {#contributing}

Omnitron은 두 개의 공개 저장소를 유지 관리합니다:

| 저장소 | 구성 내용 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 런타임, 패키지, 슈퍼바이저, CLI 및 웹 콘솔 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 이 문서 사이트 |

각 저장소에는 고유한 패키지 매니페스트와 잠금 파일(lockfile)이 있습니다. 저장소 위치는
독립적으로 선택하십시오. 문서 소스 검증은 별도로 확보한 Omni 체크아웃 경로를
명시적 인수로 받으며, 웹사이트 저장소가 상위 디렉터리에서 이를 자동으로 찾지
않습니다. 아래 예시의 절대 경로는 본인 환경의 경로로 바꾸어 사용하십시오.

## 런타임 작업하기 {#work-on-the-runtime}

빌드할 패키지에 맞는 [런타임 요구 사항](../getting-started/installation.md#prerequisites)과 워크스페이스 `package.json`에 선언된 pnpm 버전을 사용하십시오.
외부 서비스를 사용하는 테스트에는 Docker가 필요합니다. 설치하기 전에 [패키지 접근 권한 확인](../getting-started/package-registry.md#access)을 참고하십시오. 이 프로젝트는 플랫폼 패키지와 서드파티 종속성을 Omnitron 레지스트리를 통해 라우팅합니다. 일반 설치에는 계정이 필요하지 않습니다.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

전체 워크스페이스 검증을 실행하기 전에 관련 패키지 검증을 먼저 실행하십시오:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron의 `pnpm -F @omnitron-dev/omnitron typecheck`는 Node.js
구현과 모든 서버 테스트를 검사합니다. `typecheck:tests`는 후자의 검사만
단독으로 실행합니다. 서버 픽스처(fixture)는 Vitest가 사용하는 모듈 해석
방식과 함께 백엔드의 엄격한 설정을 그대로 유지합니다. `pnpm -F @omnitron/console typecheck`는
동일한 Prism 및 브라우저 계약을 기준으로 브라우저 구현과 모든 Console
테스트를 검사합니다. 이러한 명령은 워크스페이스 CI typecheck 작업에서 실행됩니다.
성공적으로 실행되는 테스트라도 현재 공개 타입을 충족해야 합니다.
더 이상 사용하지 않는 픽스처 필드나 누락된 근거를 타입 캐스팅 뒤에 숨기지 마십시오.

다음과 같이 pnpm 스크립트에 테스트 경로를 직접 전달할 수 있습니다:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

루트의 `pnpm test`는 워크스페이스 테스트 스위트를 실행합니다. `pnpm test:ci`는 전용
Compose 프로젝트를 시작하고 해당 스위트를 실행한 뒤, 성공 또는 실패 여부와 관계없이
테스트 리소스를 제거합니다. CI는 주요 릴리스 및 보안 게이트 외에도 전체 스위트를
실행합니다. 특정 게이트의 통과가 전체 실행을 대체하지는 않습니다. 로컬에서 반복
테스트를 수행할 때는 대신 `pnpm test:up`과 `pnpm test:down`을 사용하십시오. Redis 기반 스위트 역시
CI에서 실제 테스트 인프라를 사용합니다. `USE_MOCK_REDIS=true`는 명시적인
단위 테스트 전용 모드이며, Redis를 사용할 수 없다고 해서 이 모드가 자동으로 선택되지는 않습니다.
단위, 통합 및 크로스 런타임 테스트 간의 차이는
[테스트](../testing/index.md) 문서를 참고하십시오.

## 종속성 함께 업데이트하기 {#update-dependencies-together}

실행 중인 배포를 변경하기 전에 격리된 체크아웃에서 매니페스트와 잠금 파일을
업데이트한 다음 빌드 및 테스트를 수행하십시오. `package.json`에 고정된 패키지 관리자
버전을 사용하십시오. 구버전 pnpm은 pnpm 12에서 생성된 모든 잠금 파일을 읽을 수 없습니다.
워크스페이스는 해석(resolution) 규칙, 패치 및 명시적 라이프사이클 스크립트 권한을
`pnpm-workspace.yaml`에 보관합니다.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

메이저 버전 마이그레이션과 피어(peer) 종속성 범위를 검토하십시오. 메이저 버전을
넘나드는 전이적(transitive) 보안 오버라이드는 실제로 이를 소비하는 API와의 호환성 검사가
필요하며, 해석 결과만 변경한다고 해서 호환성이 보장되는 것은 아닙니다. 패키지 관리자의
공급망 검사를 유지하고 버전별 예외 사항을 검토하십시오. 영향을 받는
런타임, 브라우저 및 CLI 경로에 대한 검사를 실행하십시오.

워크스페이스는 `pnpm-workspace.yaml`에 선언된 호이스팅된(hoisted) pnpm 레이아웃을 사용합니다
(`package.json`에 pnpm `12.31.0`이 고정되어 있으며, 선택적 Bun 호환성을 위해
루트 `workspaces`와 `overrides`가 설정되어 있습니다).
또한 KB 추출 툴체인을 위해 표준 `bundledDependencies` 아카이브를 활성화하여,
`ts-morph`와 그 종속성 트리가 검증된 잠금 파일 기준으로 함께 패키징됩니다. 이를 통해
수정된 glob 구현이 배포 패키지에 유지됩니다. 소비자는 자체 설치 레이아웃을 선택할 수 있으며
Omnitron의 워크스페이스 오버라이드가 필요하지 않습니다. 워크스페이스 레이아웃을
변경할 때는 `pnpm install --frozen-lockfile`로 다시 설치하십시오. 로컬
패키지 관리자 설정이 추적 중인 레이아웃을 재정의해서는 안 됩니다.

워크스페이스는 네이티브 TypeScript 7 컴파일러를 `@typescript/native`로 설치하고,
현재 호환되는 Compiler API를 `@typescript/typescript6` npm 별칭을 통해
`typescript`로 설치합니다. `tsc`는 네이티브 컴파일러를 사용하며, ESLint와
API 기반 도구는 호환성 패키지를 사용합니다. 두 패키지 모두 개발 도구일 뿐
애플리케이션의 런타임 요구 사항이 아닙니다.

`pnpm check:packages`는 모든 공개 워크스페이스를 패키징하고 선언된 모든
내보내기(exports), 타입, 자체 포함 소스 맵 및 명령 진입점이 아카이브에 존재하는지
검증합니다(`pnpm exec xec check-packages --archives <inventory.json>`은
다시 패키징하지 않고 이미 패키징된 릴리스 인벤토리를 검증합니다). CI는 빌드 후
이를 실행합니다. 세 개의 독립적인 설치 환경에서 아카이브를 테스트하려면
`--install-consumer /absolute/new/directory`를 추가하십시오. CLI 런타임과 Lumen은 각각 일반
`npm install`을 사용합니다. 전체 SDK는 새 잠금 파일에서 `npm ci`로 설치됩니다.
각 설치는 아카이브를 검증하고 프로덕션 종속성에 대한 보안 감사(audit)를 수행합니다.
릴리스 준비에는 해당 감사와 TypeScript 추출 및 SQLite 저널 쓰기/읽기를 포함한
공개 런타임 검사가 필수입니다. 감사를 수행할 수 없거나
보고된 취약점이 있으면 준비가 실패하며, 워크스페이스 감사가 깨끗하더라도
이 소비자 검사를 대체할 수 없습니다.

라이브러리가 개발 종속성을 내장하는 경우 `package.json#tsup.noExternal`에
정확한 패키지 이름을 나열하고 tsup 빌드에서 해당 목록을 사용하십시오. 소스 검사는
해당 빌드 입력을 허용하지만, 아카이브 검사는 소비자 머신에서 여전히 해당 패키지를
필요로 하게 만드는 JavaScript 임포트나 타입 선언을 거부합니다.

Netron React는 ESM과 CommonJS 선언을 모두 제공합니다. 테스트 패키지는
CommonJS 진입 조건에 Node.js 22.12+의 네이티브 `require(esm)` 지원을 사용합니다.
동일한 패키지 아티팩트를 기준으로 소비자 애플리케이션을 검증하고, Titan이
애플리케이션당 단일 인스턴스로 해석되도록 하십시오. 롤백을 위해 이전 잠금 파일,
아티팩트 및 상태 스냅샷을 보존하십시오. 구버전 런타임을 고정하는 불변 실험은
업그레이드된 환경에 대해 별도로 등록해야 합니다. 기록된 해시를 교체하면
실험을 재현하는 것이 아니라 실험 자체를 변경하게 됩니다.

Omnitron 워크스페이스는 루트 매니페스트에 Xec를 고정합니다. 패키지 매니페스트와 커밋된 잠금 파일은 각 종속성과 그 무결성을 식별합니다. 워크스페이스 구성은 오버라이드와 패치를 선언합니다. `vendor/` 아래에 기록된 아카이브를 포함하여 이전 빌드를 재현할 때는 태그된 릴리스를 확인하십시오. 이러한 입력을 업데이트할 때는 종속성 및 패키지 소비자 검사를 실행하십시오. Omnitron에 두 번째 SSH 전송 계층을 추가하지 마십시오.

Omnitron 0.4.13부터 백업 복구에는 Xec Core 0.13.2
실행 소유권(execution-ownership) 계약이 필요합니다. 릴리스 준비 과정에서는 버전을 변경하거나
빌드를 시작하기 전에 선언된 애플리케이션 종속성과 설치된 패키지를 모두 확인합니다.
로컬 격리 빌드에서도 동결 설치(frozen install) 후 해당 확인을 반복합니다.
이 계약을 업데이트할 때는 준비 단계 전에 필요한 Xec 패키지를 배포하고
잠금 파일을 업데이트하십시오. 계약이 누락되면 명시적으로 실패합니다. 기존의 봉인된(sealed) 아카이브는
다시 빌드하지 않고도 계속 검사하거나 배포할 수 있습니다. 저장소 드라이버는 여전히 고정된 배포판 CLI이며,
로컬에서 빌드한 Xec 바이너리는 필수 배포 런타임 계약을 대체할 수 없습니다.

Omnitron 소스를 기준으로 개발하는 소비자는 단일 체크아웃을 가리키는 상대 `link:`
종속성을 사용할 수 있습니다. 이때 매니페스트와 워크스페이스 오버라이드가
일치하도록 유지하십시오. 릴리스 빌더는 깨끗한 Git 클론으로 해당 레이아웃을 재현하고
모든 프레임워크 링크가 선택된 클론 내부로 해석되는지 검사합니다. pnpm 12
잠금 파일에는 도구 패키지와 애플리케이션 패키지를 위한 별도의 YAML 문서가 포함되어 있으며,
릴리스 도구는 이러한 문서 전반에서 애플리케이션 임포터(importer) 그래프를 읽습니다.

## 문서 작업하기 {#work-on-the-documentation}

원하는 디렉터리에 웹사이트 저장소를 클론하십시오. 배포된 렌더러로
사이트를 설치, 미리 보기 또는 빌드하는 데에는 Omni 체크아웃이 필요하지 않습니다:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

개발 서버는 로컬 URL을 출력합니다. 변경 사항을 제출하기 전에
웹사이트 저장소 루트에서 다음 검사를 실행하십시오:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

프로덕션 빌드는 깨진 페이지 링크와 앵커가 있으면 실패합니다. `pnpm serve`로
프로덕션 빌드에 대해 검색 기능을 테스트하십시오. 로컬 검색 인덱스는
빌드 중에 생성됩니다.

소스 인벤토리 검사에는 추가로 `src/data/api-index.json`에 기록된 Omni 소스
리비전이 필요합니다. 본문 텍스트만 수정하는 경우, 다음 명령을 실행하면
해당 리비전의 별도 소스 체크아웃을 생성합니다. 웹사이트 루트에서 실행하고
`OMNI_SOURCE_DIR`에는 아직 사용되지 않은 대상 경로를 지정하십시오. 웹사이트와 상위 디렉터리를 공유할 필요는 없습니다:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

이 인벤토리 검사는 Omni 런타임을 설치하거나 빌드하지 않아도 됩니다.
기존 소스 체크아웃을 사용하는 경우, `OMNI_SOURCE_DIR`을 해당 절대 경로로 설정하고
`git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`로 커밋을 확인한 다음 웹사이트 루트에서
`pnpm check:source "$OMNI_SOURCE_DIR"`를 실행하십시오.

이 검사는 인벤토리, CLI 명령, 패키지 하위 경로, 기본값,
서비스 이름 및 카탈로그 커버리지를 소스와 비교합니다. 또한 생성된 API 인덱스를
해당 체크아웃의 정확한 커밋과 대조하여 검증합니다. 다만 문서의 모든 예제가
실제로 실행되는지까지 검증하지는 않으므로, 수정한 예제는 직접 실행해 보십시오.

최신 공개 API를 문서화할 때는 해당 변경 사항이 커밋된 깨끗한
플랫폼 체크아웃으로 `OMNI_SOURCE_DIR`을 설정하십시오. 웹사이트 루트에서
`pnpm docs:api "$OMNI_SOURCE_DIR"`을 실행하고 가이드 변경 사항과 함께 생성된 인덱스를
검토하십시오. 웹사이트를 푸시하기 전에 해당 정확한 Omni 커밋을 먼저 푸시하십시오. CI가 문서를 검증하기
전에 해당 커밋을 체크아웃하며, 선언 링크도 그 커밋을 가리킵니다. 게시되지 않은
소스 리비전은 체크아웃 시 `upload-pack: not our ref` 오류로 실패합니다. 검토된 소스를 푸시한 뒤
고정 커밋을 변경하지 않고 검사를 다시 실행하십시오. 사이트 렌더러와 라이브 예제는
계속해서 웹사이트 잠금 파일에 있는 배포판 Lumen 및 Prism 버전을 사용합니다.

## 유용한 문서 작성하기 {#write-a-useful-page}

결과와 사전 요구 사항을 먼저 명시하십시오. 실행 가능한 예제에는 전체 파일 이름을 사용하고,
발췌본은 발췌본으로 표시하십시오. 독자에게 영향을 미치는 부분에서는
구성 기본값, 오류, 라이프사이클 동작 및 다음 운영 단계를 설명하십시오.

- 문장형 대소문자(sentence case), 명시적인 코드 언어 지정 및 상대 링크를 사용하십시오.
- 서드파티 참조는 실제 종속성이나 연동 대상과 관련된 내용으로만 유지하십시오.
- 중립적인 예제 이름과 예약된 예제 도메인을 사용하십시오.
- 새 체크아웃에서도 확인할 수 있는 공개 소스 경로로 링크하십시오.
- 제안 사항은 **Design RFC**로 표시하고 이미 출시된 API와 구분하십시오.
- 독자가 문서를 찾을 수 있도록 `src/data/sidebars.json`에 페이지를 추가하십시오.

## 코드 변경하기 {#change-the-code}

패키지의 기존 규칙과 저장소 지침을 따르십시오. 리팩터링 중에는
대체된 구현, 별칭 및 해당 호출자를 같은 변경 사항 안에서 제거하십시오.
공개 내보내기, 테스트 및 문서를 함께 업데이트하고, 공개 계약이 변경될 때는
마이그레이션 방법을 문서화하십시오. 버그 수정의 경우 실패했던 동작을 검증하는
회귀 테스트를 추가하십시오.

타입 전용 임포트(type-only import)를 명시적으로 유지하고 상대 ESM 임포트에는 `.js`
확장자를 사용하십시오. 저장소의 린트 및 포매팅 구성을 사용하십시오.

## 변경 사항 제출하기 {#submit-a-change}

변경한 저장소에 범위가 명확한 풀 리퀘스트(PR)를 여십시오. 문제,
결과 동작 및 실제로 실행한 검사를 설명하십시오. 코드와 매뉴얼을
함께 변경해야 하는 경우 관련 문서 PR을 연결하십시오.

`fix(titan-cache): invalidate tagged entries` 또는
`docs(netron): explain HTTP startup`처럼 내용을 잘 설명하는
컨벤셔널 커밋(conventional commit) 제목을 사용하십시오.

## 릴리스 프로세스 {#release-process}

이 저장소는 스크립팅 엔진으로 Xec를 사용합니다. `pnpm install --frozen-lockfile`로 설치된 고정(pinned) CLI를 통해 체크인된 레시피를 실행하세요. `pnpm release`는 `pnpm exec xec release`와 동일한 진입점입니다. 별도의 임시 퍼블리셔나 개인 셸 설정은 필요하지 않습니다.

구현체는 `.xec/commands/` 아래의 `release`, `release-build`, `check-packages`, `reproduce`, `update`에 있습니다. 이들은 옵션, 인자 및 업데이트 하위 명령을 Xec에 직접 등록하므로, 별도의 두 번째 인자 파서나 대체 릴리스 스크립트는 존재하지 않습니다. `pnpm exec xec release --help`, `pnpm exec xec update --help` 또는 특정 하위 명령의 `--help`를 사용하세요. 알 수 없는 옵션, 추가 인자, 그리고 서로 충돌하는 릴리스 작업은 실행 전에 실패 처리됩니다.

깨끗한 상태의 `main` 브랜치에서 아직 사용되지 않은 안정 버전 `VERSION`을 선택하고, `CHANGELOG.md`의 `## [Unreleased]` 아래에 변경 사항을 기록한 뒤 패키지 인벤토리와 계획을 점검합니다.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

드라이 런(dry run)은 버전을 예약하지 않고 원격 태그와 패키지 사용 가능 여부를 확인합니다. 전체 릴리스를 진행하려면 지정된 퍼블리셔가 운영자 호스트에서 다음 명령을 실행합니다. **이 명령은 소스와 태그를 푸시하고 패키지를 배포하며 GitHub 릴리스를 생성합니다.** 실행 중인 서비스에는 영향을 주지 않습니다.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship`은 GitHub에서 Linux 준비 작업을 요청하고 정확한 커밋에 대한 필수 소스 CI 작업이 완료될 때까지 대기합니다. Xec는 로컬 퍼블리셔가 업로드하기 전에 봉인된(sealed) 배치와 태그를 검증합니다. 아카이브, 버전, Git 리비전 및 릴리스 노트 확인이 완료되면 최종 `complete: true` 영수증(receipt)이 생성됩니다. `--published`는 로컬 아카이브와 무관하게 공개 레지스트리 메타데이터를 GitHub 태그 및 인벤토리와 비교합니다.

### 로컬에서 준비하기 {#prepare-a-release-locally}

로컬에서 먼저 준비한 뒤 나중에 배포하려면 정확한 소스 커밋에서 시작하세요.

```sh
pnpm exec xec release <version> --prepare
```

이 명령은 동기화된 공개 버전을 커밋하고, 격리된 소스 내보내기 환경에서 패키지 아카이브를 빌드 및 검사하며, 컨슈머 수용 검사(consumer acceptance)가 통과한 후 로컬 주석 태그(annotated tag)를 생성합니다. 배포 시에는 이렇게 수용된 아카이브를 사용합니다. 독립 빌드 비교, CI 및 네이티브 전환/롤백은 아래의 별도 런타임 검증(runtime qualification)에 속하며, npm 배포에는 해당 검증이나 설치 활성화가 필요하지 않습니다.

프로듀서(producer)는 런타임을 한 번만 빌드하고 동결합니다. Xec는 각 공개 패키지를 한 번만 패킹하고, 정확한 소스 출처(provenance)를 추가하며, 패킹된 아카이브 내부의 자체 포함(self-contained) 소스 맵을 포함해 검증을 수행한 뒤, 컨슈머 수용 검사 전에 생성된 불변(immutable) 배치를 보존합니다. 컨슈머 검사는 바로 그 동일한 아카이브 바이트를 읽으며, 대체 아카이브를 다시 패킹하지 않습니다. 이 규약에는 배포된 Xec Ops가 필요합니다. Omnitron 0.4.51의 경우 워크스페이스와 CLI는 호환되는 Xec 패키지를 `^0.13.11`로 고정합니다. 체크인된 잠금 파일(lockfile)을 그대로 유지하세요.

수용 검사에 실패하면 동일한 깨끗한 커밋과 입력으로 `--prepare`를 다시 실행하세요. Xec는 `producer.json`과 모든 아카이브를 검증한 다음, 새로운 소스 전용 스냅샷에서 수용 검사를 실행합니다. 이때 검증 도구는 설치하지만 프로듀서를 다시 빌드하지는 않습니다. 최종 `release.json`은 수용 검사와 정리가 모두 성공한 후에만 기록됩니다. 입력이 변경되었거나 아카이브가 손상된 경우, 조용히 다른 빌드를 시작하는 캐시 미스로 처리하지 않고 명시적으로 거부합니다.

런타임 검증(runtime qualification)은 수용된 첫 번째 빌드를 검증하고, 새로운 체크아웃과 고정된 설치 환경에서 한 번의 추가 빌드를 수행합니다. 따라서 준비 단계와 런타임 검증 단계는 총 두 번의 독립적인 클린 빌드를 사용합니다. 두 빌드 모두 빌드 캐시 읽기를 비활성화한 상태에서 동일한 커밋, Node 버전, 플랫폼, 아키텍처, 고정된 pnpm 및 빌드 정책을 사용합니다. 환경 변수는 기존 환경 위에 덮어쓰지 않고 명시적으로 교체됩니다. 즉, 필요한 시스템/도구/캐시 설정과 공개 Vite 입력만 선택되며, 데몬 권한과 주변 Turbo 자격 증명은 제외됩니다. 영수증은 자격 증명 값을 기록하지 않으면서 환경 및 구성 다이제스트, 고정된 잠금 파일, 설치된 Xec 드라이버 클로저를 바인딩합니다. `NODE_OPTIONS`는 리소스 및 진단 제한을 설정할 수는 있지만, 프로듀서에 외부 로더를 주입할 수는 없습니다. 두 프로듀서 모두 네이티브 부수 효과 캐시를 복원하지 않고 체크인된 pnpm 정책에 따라 대기 중인 의존성 빌드를 실행합니다. 봉인된 런타임, Console, 그리고 정규화된 패키지 아카이브는 반드시 일치해야 합니다. 준비 증거가 누락되었거나 변경되었거나 호환되지 않으면 검증이 중단됩니다. CI 및 네이티브 작업은 여전히 자체 대상별 빌드를 수행합니다. 독립 실행형 `pnpm check:reproducibility` 게이트는 준비 결과물이 제공되지 않은 경우 두 번의 새로운 빌드를 수행합니다.

각 워크스페이스 빌드 내에서 `pnpm build`는 `scripts/ci/workspace-build.mjs`를 실행하여 하나의 Turbo 그래프에서 `build`와 `build:titan`을 요청하고 계획된 작업과 입력 해시를 `.turbo/runs/*.json`과 대조 검증하므로, 선언된 순서가 유지되면서도 공유 사전 작업이 한 번만 실행됩니다. `pnpm exec xec verify --ci --serial`은 리소스가 제한된 빌더를 격리할 때 `--concurrency=1` 및 `--workspace-concurrency=1` 옵션으로 검증 스위트를 실행합니다. 전체 워크스페이스 테스트 작업은 해당 빌드를 완료한 후 `TURBO_FORCE=true`를 설정해 `pnpm test:ci --only`를 실행합니다. 이를 통해 모든 일반 패키지 테스트는 캐시된 결과를 복원하지 않고 실행되며, 빌드 사전 요구 사항도 이미 준비된 상태가 됩니다. 일반 개발자 명령인 `pnpm test:ci`는 여전히 사전 요구 사항을 빌드합니다. 이러한 구성은 중복 작업을 제거하며, 전체 릴리스 소요 시간은 로컬 및 원격 실행 완료 시간에 따라 달라집니다.

CI 재현성(reproducibility) 작업은 고정된 Xec 엔진을 호출하는 `pnpm check:reproducibility`를 실행하기 전에 이와 동일한 고정 워크스페이스를 설치합니다. 새로운 러너(runner)는 전역으로 설치된 Xec나 다른 작업의 빌드 출력에 의존하지 않습니다.

관리형 설치 환경의 전환을 위해 런타임 검증을 실행합니다:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source`는 CI를 위해 정확한 소스 브랜치만 푸시합니다. Git 배포를 별도로 처리하는 경우 이 옵션을 생략하세요. 독립 빌드 비교, CI, 그리고 네이티브 전환/롤백은 병렬로 실행됩니다. `.xec/release-policy.mjs`는 CI 실행기(executor)와 정확한 Node 버전을 선택합니다. 이 저장소는 GitHub Actions를 사용하지만, 애플리케이션 배포에는 GitHub가 필요하지 않습니다.

이 검증은 모든 결과를 후보 커밋, 이전 백엔드, 정책 및 빌드 Node 버전에 바인딩합니다. 구성된 모든 CI 작업과, 구성된 모든 Node 버전에서의 네이티브 전환 및 롤백 통과가 필요합니다. 이러한 검사가 통과되어야 런타임 업데이트가 허용되며, npm 수용 검사만으로는 이를 충족할 수 없습니다. 워크플로 디스패치 응답이 유실되더라도 저장된 의도(intent)를 통해 조정되므로, 명령을 반복 실행해도 중복 디스패치가 발생하지 않습니다. 실패한 네이티브 실행은 실패 상태로 남습니다. GitHub 실행을 명시적으로 재시도하기 전에 원인을 점검하세요. 검증을 재개하면 Xec가 새로운 시도를 감지합니다.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

준비 증거는 `.release-artifacts/qualification/<commit>/preparation/` 아래에 보관됩니다. 런타임의 `BUILD.json`은 프로덕션 빌드 생성을 기록하며, `PREPARATION.json`, `sdk/`, `sdk-inventory.json`은 Xec가 수용된 배치를 봉인한 후에만 최종 확정됩니다. `BUILD.json` 단독으로는 컨슈머 수용 검사나 배포 권한을 의미하지 않습니다. 검증 디렉터리에는 각 단계의 증거가 담긴 `qualification.json`과 함께, 수용된 독립 빌드의 `QUALIFICATION.json`, 런타임 및 SDK 아카이브가 보관됩니다. 재개 시 완료된 단계는 재검증된 후 재사용됩니다. 불완전한 빌드 디렉터리는 완료된 영수증으로 간주되지 않습니다. `--qualify`를 반복 실행하면 이 런타임 검증이 재개되며, 패키지를 배포하지는 않습니다.

`pnpm exec xec release <version> --status`는 빌드, 워크플로 디스패치 또는 영수증 변경 없이 수용된 npm 아카이브와 배포 영수증을 확인합니다. 이 명령은 런타임 활성화 준비 상태가 아니라 배포 준비 상태를 보고합니다.

네이티브 CI는 실제로 테스트된 Linux 런타임을 보존합니다. Xec는 이를 다운로드하여 소스, 실행(run), 시도(attempt), 아카이브 체크섬 및 런타임 다이제스트를 검증하고, Omnitron의 아카이브 검증기로 압축을 해제합니다. 외부 빌드 볼륨을 사용하려면 릴리스 체크아웃, 임시 디렉터리 및 패키지 관리자 캐시를 해당 볼륨에 배치하세요. Unix 환경에서 Xec는 `.release-artifacts`와 그 버전 디렉터리가 릴리스 운영자 소유이며 권한 모드가 `0700`인 실제 디렉터리일 것을 요구합니다. `origin`이 프로젝트 저장소를 가리키는 해당 체크아웃에서 작업을 마무리하세요.

패키지 준비 단계에서는 CLI와 Netron React를 함께, 전체 공개 SDK를, 그리고 Lumen을 단독으로 테스트합니다. Lumen의 SSR, MCP 및 브라우저 검사는 설치된 패키지와 그 선택적 의존성(optional dependencies)을 사용합니다. `.release-artifacts/<version>/<commit>/` 아래의 `release.json`, SHA-512 다이제스트 및 `NOTES.md`를 확인하세요.

봉인된 배치를 배포합니다:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

배포 단계에서는 수용된 아카이브 인벤토리, 정규(canonical) 프로듀서 및 수용 영수증, 소스 커밋, 레시피, 정책 및 의존성 잠금 파일을 검증합니다. 수용 검사 누락, 불완전한 정리 또는 증거 변경이 있으면 배포가 차단됩니다. 배포 시에는 빌드, 컨슈머 검사 또는 런타임 트리 해싱을 반복하지 않으며, 배포 프로세스는 기록된 프로듀서와 다른 Node 버전이나 환경을 사용할 수 있습니다.

관리형 퍼블리셔만 봉인된 아카이브를 업로드할 수 있습니다. GitHub 워크플로는 의존성을 익명으로 다운로드하므로 배포할 수 없습니다. 별도로 준비된 배치라 하더라도 로컬 운영자는 `main`의 정확한 리비전에 대해 성공적으로 완료된 소스 CI 푸시가 필요합니다.

### 레지스트리 접근 및 복구 {#browser-approval-for-a-package-batch}

원본 버전 커밋, 주석 태그(annotated tag) 및 `.release-artifacts/` 디렉터리를 유지합니다. 남은 작업을 확인하려면 `pnpm exec xec release "$VERSION" --status`를 사용합니다.

| 관측 상태 | 다음 단계 |
| --- | --- |
| `waiting-for-preparation` | 동일한 커밋에서 기존 `--ship --managed-registry`를 다시 실행하여 기록된 GitHub 요청을 찾습니다. |
| `awaiting-acceptance` | 로컬 준비를 위해 `--prepare`를 다시 실행합니다. Xec이 봉인된(sealed) 아카이브를 재사용합니다. |
| `prepared` | `--finish --managed-registry`를 사용합니다. Xec이 태그를 푸시하기 전에 전체 배치를 검사합니다. |
| `partial-publication` | 원본 업로드 영수증(receipt)을 확인합니다. 불확실한 부분을 모두 해소한 후 정확한 원격 태그와 함께 `--resume --managed-registry`를 사용합니다. |
| `registry-receipts-complete` | `--published`로 검증합니다. GitHub 릴리스가 누락된 경우 별도로 복구합니다. |

결과가 불확실한 업로드는 이미 성공했을 가능성이 있습니다. 계속 진행하기 전에 레지스트리 운영자에게 저장된 버전을 확인하십시오. 저널(journal)은 훼손하지 말고 그대로 유지해야 합니다. 테스트 목적으로 업로드를 두 번 시도하는 것은 안전하지 않습니다.

누락된 GitHub 릴리스를 복구하려면 원본 아카이브, 노트 및 영수증이 포함된 원본 태그의 클린 체크아웃 루트로 `CHECKOUT`을 설정하십시오. 현재 드라이버는 태그와 다운로드된 아카이브를 검증하고 GitHub 릴리스를 생성할 수 있습니다. 단, 패키지를 업로드하거나 기존 릴리스를 변경할 수는 없습니다.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 미제출 초안 수정 {#correct-an-unsubmitted-draft}

로컬 준비 이후 검증(qualification) 단계에서 결함이 발견되면, 원본 아카이브와 함께 동일한 저장소의 클린 체크아웃에 준비된 커밋을 보존하십시오. 수정 사항을 `main`에 커밋한 다음, `main`에서 `pnpm exec xec release <version> --supersede <old-checkout>`을 실행합니다. Xec은 이전의 봉인된 아티팩트를 검증하고, 배포 저널이나 원격 태그가 있는 경우 이를 거부하며, compare-and-swap 방식으로 이전 로컬 태그를 제거하기 전에 주석 객체(annotated object)를 `refs/release-attempts/` 아래에 보존합니다. npm 버전이나 원격 참조(reference)는 절대 변경하지 않습니다. 그런 다음 새 커밋에서 준비 과정을 다시 진행합니다. 이미 제출된 릴리스는 정확한 바이트를 그대로 이어서 재개하거나 새 버전을 사용해야 합니다.

### 관리형 컨트롤러 업데이트 {#managed-controller-updates}

Xec은 Omnitron의 기존 수명 주기 API를 통해 업데이트를 조율합니다. 데몬이 역할 검사, 불변 런타임 핀(pin), 작업 잠금, 진행 상태 및 롤백을 담당합니다. Xec은 SSH를 통해 서비스를 중지하거나 별도의 프로세스 소유자(process owner)를 구현하지 않습니다.

검증된 체크아웃에서, 배포된 릴리스 버전에 대해 선택한 등록된 원격 노드를 준비합니다:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

이 레시피는 보관된 네이티브 런타임을 가져오고, 일치하는 변형(variant)을 스테이징한 뒤, 내구성 있는 Omnitron 계획을 반환합니다. 런타임을 바로 활성화하지는 않습니다. 계획을 적용하기 전에 해당 계획과 영향도를 검토한 후 적용하십시오(검토된 계획과 일치하도록 `--release <version>`을 지정하고, 관리형 레지스트리에서 가져오는 경우 `--managed-registry`를 함께 지정합니다):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

계획을 수립하기 전에 배포된 버전을 검증하거나 커밋 런타임을 가져오려면 `pnpm exec xec update qualify <version>` 또는 `pnpm exec xec update fetch <commit>`을 사용합니다.

차단되었거나 상태가 불확실한 작업은 영수증을 유지하며 컨트롤러의 사유와 함께 0이 아닌 종료 상태를 반환합니다. 마이그레이션 비호환성은 별도의 데이터베이스 전환이 필요하며, 레시피는 이러한 거부를 우회하지 않습니다.

알려진 계획 요청을 재사용하려면 `--request-id <uuid>`를 사용합니다. 활성화 응답이 유실된 경우에는 해당 ID를 검사하거나 조정(reconcile)해야 하며, 활성화를 맹목적으로 재실행해서는 안 됩니다. 다른 빌더에서 이미 검증된 런타임은 `--runtime <directory>`로 지정할 수 있습니다. `--cli <executable>`은 플릿(fleet) 컨트롤러 CLI를 선택합니다.

완료된 로컬 개발 배치에는 네이티브 local-sync 명령(또는 로컬 스택 범위가 변경되지 않은 경우 `local-auto`)을 사용합니다:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

준비를 실행하면 감독(supervision), Console 및 정확한 로컬 스택 선택 항목에 대한 검토 결과가 반환됩니다. 다이제스트를 적용하면 해당 애플리케이션들이 재시작될 수 있으므로 먼저 적용 범위와 복구 제한 사항을 검토하십시오. 작업이 중단된 후에는 상태를 점검합니다. 후보 빌드가 이미 검토된 상태를 제공하고 있다면 `local-sync --review <sha256> --reconcile`을 사용하십시오. 이 명령은 아무것도 재시작하지 않고 전체 수락(acceptance) 여부를 확인합니다. 필요한 경우 `local-sync --review <sha256> --rollback`으로 복원을 요청합니다. 만료된 수락 관측 결과는 미확인 상태로 남으며 그 자체로 추가 재시작을 승인하지 않습니다. 배치 간에 검증된 빌드를 유지하려면 `OMNITRON_DEV_CACHE`를 설정하거나 `--cache-dir`을 사용하십시오. 상태 확인, 조정(reconciliation) 및 복구 작업은 보관된 증거를 재사용하며 빌드를 새로 시작하지 않습니다. 지원하는 로컬 명령에는 `local-stage`(적용 없이 후보 아티팩트 스테이징), `local-cleanup`(`--status`로 빌드 캐시 점검, 또는 `--installed --status` 및 `--installed --review <sha256>`으로 최신 5개 버전, 최근 사용된 트리 및 활성/롤백/Docker 참조를 보호하면서 `$OMNITRON_HOME/runtime/releases/` 아래의 참조되지 않는 설치된 런타임 정리), `revalidate`(봉인된 `--reader-commit` CLI를 통해 `stack revalidate --checkout-restart` 실행), `reattest`(로컬 프로젝트 하나의 보존 실행 확인. `reattest`와 `local-auto` 모두 저장소 객체 형식과 일치하는 전체 SHA-1 또는 SHA-256 컨슈머 커밋을 허용하는 반면 `--reader-commit`과 프레임워크 커밋은 40자 SHA-1로 유지되며, `local-auto`는 준비 전과 활성화 전에 `omnitron --json sdk status --project-dir <root> --stack <stack>`을 통해 별도로 수락된 `stack-reattest` `scopedReview` 핸드오프를 검증함), 그리고 Console 컨테이너 예약을 관리하기 위한 `local-sync --reserve-console` / `--discard-console`이 포함됩니다. 클린 로컬 커밋은 `.runtime-build.lock` 아래의 검증된 동결(frozen) `node_modules` 트리를 재사용하며, 빌드 공간 검사는 2초마다 여유 공간을 샘플링합니다(macOS 디스크 이미지 백킹 볼륨 자동 감지 포함. 1–8 GiB 범위로 제한되는 1/64 용량 하한선은 `OMNITRON_DEV_CACHE_RESERVE_MIB`로 높일 수 있음).

무인 Linux 배포 및 직접 콜드(cold) A→C 호스트 시스템 교체의 경우 통합 배포 명령과 런처 생성기를 사용합니다:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy`는 `kind: 'platform'`(직접 A→C Linux 전환), `kind: 'owner'`(호스트 인그레스 유지 관리를 포함한 프로젝트 제공 `ownerAdapter`), 그리고 등록된 스택 정책(`stackAuto`)을 처리합니다. `xec host-client`는 등록된 서비스 계정의 CLI를 실행하기 위해 `runuser`를 통해 root 권한을 해제하는 `0700` 런처를 작성합니다. `xec publish-initial-runtime`은 고정된 `@xec-sh/linux-fs` `0.13.10`이 포함된 검증된 Linux x64 `v24.10.0` 초기 설치 배포판을 검증/재개하거나 Console의 **Install Omnitron**을 위해 `$OMNITRON_HOME/initial-node-catalog/<artifact>`로 가져옵니다.

백엔드 전용 전환의 경우 아래의 별도 명령을 사용하면 실행 소유자(execution owner)가 유지됩니다. Xec은 승인 검사(admission check)가 후보의 요구 사항을 이해할 수 있도록 봉인된 후보 자체의 Node 및 CLI를 실행합니다. 이러한 로컬 검사/적용 작업에서는 `--cli`로 이전 버전의 CLI를 대체할 수 없습니다:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

이 명령들은 실행 소유자를 그대로 유지합니다. 필요한 소유자, 가디언(guardian) 또는 스키마 전환은 Omnitron에 의해 보고되며 자체적으로 검토된 계획을 따라야 합니다. 이러한 전환은 백엔드 업데이트에 조용히 통합되지 않습니다. 배포 구성상 필요한 경우 Console 컨테이너 업데이트 역시 별도의 서비스 작업으로 수행됩니다.

CI 리허설은 루프백 레지스트리를 대상으로 실제 Xec CLI를 통해 릴리스를 실행합니다. 여기에는 부분 배포, 지연된 가시성, 다이제스트 충돌 및 정확한 Git 참조(ref)가 포함됩니다. 검증(qualification) 테스트는 실패 및 건너뛴 작업, 유실된 디스패치 응답, 재개된 빌드 및 불완전한 증거를 다룹니다. 업데이트 테스트는 계획 수립 단계에서 백엔드를 활성화할 수 없으며 불확실한 활성화가 반복 실행되지 않음을 검증합니다.

## 문제 보고 {#report-a-problem}

[소스 이슈](https://github.com/omnitron-dev/omni/issues/new)에 패키지 버전, Node.js 버전, 운영 체제, 예상 동작, 실제 관측된 동작 및 최소 재현 사례를 포함하여 제출해 주십시오. 문서 관련 문제는 [웹사이트 저장소](https://github.com/omnitron-dev/website/issues/new)에 보고해 주십시오. 보안 관련 보고는 [보안 정책](./security.md)을 따르시기 바랍니다.

모든 기여에는 프로젝트의 MIT 라이선스가 적용됩니다.
