---
sidebar_position: 0
id: "ko/getting-started/package-registry"
slug: "/ko/docs/getting-started/package-registry"
title: "패키지 레지스트리"
description: "토큰 없이 배포된 패키지를 설치하고, 패키지 소스를 확인하며, 라우팅 또는 무결성 오류를 해결합니다."
locale: "ko"
canonicalId: "getting-started/package-registry"
canonicalSha256: "bdefba4ef8a497cf"
---

# Omnitron 레지스트리에 연결하기 {#connect-to-the-omnitron-registry}

**로그인하지 않고도 패키지를 설치할 수 있습니다.** Omnitron, Xec, Kysera 및 해당 서드파티 의존성에는 `https://registry.omnitron.dev/`를 사용하세요. 게시자(publisher)에게만 별도의 접근 권한이 필요합니다.

| 필요한 작업 | 시작 위치 |
| --- | --- |
| 첫 번째 패키지 확인 | [배포된 버전 읽기](#access) |
| 애플리케이션 구성 | [프로젝트 레지스트리 설정](#project) |
| CI에서 빌드 | [고정(frozen) 락파일 사용](#ci) |
| 플랫폼 릴리스 게시 | [릴리스 프로세스](../community/contributing.md#release-process) |

## 1. 패키지 접근 확인 {#access}

프로젝트 설정을 변경하기 전에 [빠른 시작](./quickstart.md)에서 사용하는 정확한 Titan 릴리스를 확인하세요.

```bash
npm view @omnitron-dev/titan@0.4.42 version --registry=https://registry.omnitron.dev/
```

출력으로 `0.4.42`가 예상됩니다. 이는 특정 패키지에 대해 배포된 메타데이터를 확인합니다. 레지스트리 루트나 ping만으로는 해당 버전을 사용할 수 있는지 확인할 수 없습니다.

## 2. 프로젝트 레지스트리 설정 {#project}

이 레지스트리는 `@omnitron-dev`, `@xec-sh`, `@kysera` 패키지를 호스팅하고 서드파티 의존성을 프록시합니다. 이러한 다운로드를 함께 유지하려면 기본 라우트와 스코프별 라우트를 모두 설정하세요.

### npm {#npm}

프로젝트의 `.npmrc`에 다음 항목을 추가하세요. npm은 전역 설치 시 프로젝트 파일을 무시하므로, 전역 CLI를 설치할 때는 `--registry=https://registry.omnitron.dev/`를 전달하세요.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

워크스페이스 루트의 `pnpm-workspace.yaml`에 이 매핑을 병합하세요. 기존 워크스페이스 패키지와 기타 설정은 그대로 유지하세요. `@` 항목은 기본 레지스트리를 설정합니다. 나머지 항목은 소유한 세 가지 스코프를 명시적으로 라우팅합니다.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

설치하기 전에 워크스페이스에서 라우트를 확인하세요. tarball URL은 `https://registry.omnitron.dev/`로 시작해야 합니다.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. 설치 및 검증 {#verify}

새 프로젝트의 경우 [빠른 시작](./quickstart.md)을 따르세요. 기존 체크아웃의 경우 고정된 패키지 매니저와 락파일을 사용하세요. `pnpm-lock.yaml`이 있으면 `pnpm install --frozen-lockfile`을 실행하고, `package-lock.json`이 있으면 `npm ci`를 실행하세요.

소스 커밋, 배포된 패키지, 실행 중인 데몬은 서로 다른 버전을 가질 수 있습니다. 업그레이드 문제를 진단하기 전에 설치된 패키지와 레지스트리 태그를 비교하세요.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

정확한 릴리스의 경우 `dist.integrity`를 락파일 및 [다운로드한 아카이브](../omnitron/releases.md#promoting-a-dependency-from-npm)의 SHA-512와 비교하세요. 실행 중인 노드의 경우 [각 역할 검사](../omnitron/cli.md#check-a-running-node)를 참조하세요.

## CI에서 패키지 읽기 {#ci}

레지스트리 라우팅, 패키지 매니저 고정 설정, 락파일을 커밋하세요. 로컬에서 실행하는 것과 동일한 고정(frozen) 명령으로 설치하세요. 게시 자격 증명은 빌드 작업, 캐시 및 로그에 포함되지 않도록 하세요.

[웹사이트 빌드](../lumen/this-site.md)는 설치하기 전에 패키지 매니저 아카이브를 락파일과 대조하여 확인합니다. 게시는 별도의 [릴리스 워크플로](../community/contributing.md#release-process)를 사용합니다.

## 설치 문제 진단 {#troubleshooting}

| 증상 | 다음 확인 사항 |
| --- | --- |
| 설치 시 `401` 또는 `E401` 발생 | 유효 URL과 사용자 구성에 남아 있는 오래된 레지스트리 자격 증명을 확인하세요. 깨끗한 환경에서 [패키지 확인](#access)을 다시 수행하세요. |
| `403` | 스코프와 작업을 확인하세요. 공개 읽기 접근 권한은 게시 권한을 부여하지 않습니다. |
| `404` | `npm view`로 정확한 패키지와 버전을 확인하세요. 해당 릴리스가 게시되었는지 확인하세요. |
| 요청이 이전 레지스트리로 전송됨 | 워크스페이스 매핑, 환경 변수 재정의(override), 락파일 내 명시적 아카이브 URL을 확인하세요. 잠긴 URL을 변경하기 전에 아카이브 다이제스트를 검증하세요. |
| pnpm이 패키지가 너무 최신이라고 보고함 | 가져온(imported) 아카이브의 게시 타임스탬프가 최근일 수 있습니다. 유예 기간(age window)을 기다리거나, SHA-512 검증 후 해당 정확한 버전에 대한 임시 예외를 요청하세요. 워크스페이스 정책은 활성화 상태로 유지하세요. |
| 무결성 불일치 | 즉시 중단하세요. 재시도하기 전에 정확한 버전, 레지스트리 응답, 락파일 및 릴리스 영수증을 비교하세요. |

이 레지스트리에는 audit 엔드포인트가 없습니다. [웹사이트 빌드](../lumen/this-site.md)는 잠긴 버전을 별도로 확인합니다. 패키지 접근 확인과 보안 권고(advisory) 확인은 독립적으로 실패할 수 있습니다.
