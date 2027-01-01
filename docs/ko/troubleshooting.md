---
sidebar_position: 4
id: "ko/troubleshooting"
slug: "/ko/docs/troubleshooting"
title: "FAQ + 문제 해결"
description: "스택 전반에서 자주 묻는 질문과 흔히 겪는 문제 해결 방법입니다."
locale: "ko"
canonicalId: "troubleshooting"
canonicalSha256: "bbb794b5c7288622"
---

# FAQ + 문제 해결 {#faq-troubleshooting}

`E401`, 누락된 패키지 버전, 잠금 파일 무결성 또는 최소 릴리스 경과 기간(minimum release age) 오류가 발생하는 경우 [레지스트리 진단](./getting-started/package-registry.md#troubleshooting)부터 확인하세요.

가장 자주 제기되는 질문과 오류를 다룹니다. 각 모듈 페이지에도
"안티패턴" 섹션이 있으며, 이 페이지에서는 여러 영역에 걸친
공통 사항을 모아 정리합니다.

## FAQ {#faq}

### 왜 데코레이터를 사용하나요? {#why-decorators}

Titan은 TypeScript 데코레이터에서 서비스, 모듈 및 주입 선언을 읽어옵니다. 배포된 구성을 사용하려면 `experimentalDecorators`와 `emitDecoratorMetadata`를 활성화하고, 부트스트래핑 전에 `reflect-metadata`를 임포트해야 합니다. 런타임에서는 명시적 토큰으로 인터페이스를 식별합니다. [빠른 시작](./getting-started/quickstart.md) · [의존성 주입](./titan/di/overview.md)

### 왜 커스텀 DI 컨테이너(Nexus)를 사용하나요? {#why-a-custom-di-container-nexus}

Nexus는 Titan 내부의 프로바이더를 관리합니다. 토큰은 무엇을 해결(resolve)할지 식별하고, 프로바이더는 인스턴스를 어떻게 생성할지 정의하며, 스코프는 인스턴스의 수명을 제어합니다. 예를 들어 데이터베이스 풀은 애플리케이션 수명 동안 유지될 수 있고, 요청 컨텍스트는 단일 호출 동안만 유지됩니다. [프로바이더 선언](./titan/di/providers.md) · [스코프](./titan/di/scopes.md)

### 왜 전송(wire) 포맷으로 JSON 대신 MessagePack을 사용하나요? {#why-messagepack-over-json-for-the-wire}

Netron의 바이너리 프로토콜은 MessagePack을 사용합니다. 일반 숫자, 문자열, 객체 또는 배열 외의 값이 필요한 경우 양쪽 끝단에서 확장 타입에 합의해야 합니다. Titan은 `Date`, `Map`, `BigInt` 등의 값에 대한 코덱을 등록합니다. 인코딩된 크기는 실제 메시지에 따라 달라집니다. [전송 타입 및 확장 코드](./titan/netron/serialization.md)

### 왜 앱별 사이드카 대신 단일 데몬을 사용하나요? {#why-one-daemon-not-per-app-sidecars}

각 노드는 등록된 애플리케이션을 위한 단일 컨트롤 플레인을 제공합니다. CLI와 Console은 Netron을 사용하여 상태를 조회하고 수명 주기 작업을 요청합니다. 상주 실행(resident execution) 방식에서는 owner가 애플리케이션 프로세스를 보유하고 guardian이 백엔드를 감독합니다. 이를 통해 백엔드를 교체하더라도 실행 중인 애플리케이션을 유지할 수 있습니다. [그림으로 보는 노드 아키텍처](./omnitron/architecture.md) · [백엔드 교체](./omnitron/backend-handoff.md)

### 왜 모노레포를 사용하나요? {#why-monorepo}

워크스페이스를 통해 유지보수자는 서비스 계약, 클라이언트 및 관련 테스트를 한꺼번에 변경할 수 있습니다. 별도 리포지토리의 애플리케이션들은 공유 타입을 패키지로 배포할 수 있습니다. 어느 구조를 사용하든 클라이언트와 서버가 독립적으로 배포되는 경우에는 호환성 계획이 필요합니다. [워크스페이스 구조](./foundations/monorepo.md)

### Titan은 프로덕션 환경에서 사용할 준비가 되었나요? {#is-titan-production-ready}

애플리케이션이 의존하는 경로를 직접 평가해 보시기 바랍니다. 대표적인 부하 조건에서 시작, 정상 종료(graceful shutdown), 의존성 실패, 마이그레이션 및 복구 동작을 검증하세요. 프로덕션 준비 가이드에서 점검 항목을 확인할 수 있으며, 호환성 페이지에서 지원되는 런타임을 안내하고 있습니다. [프로덕션 준비 상태](./deployment/production-readiness.md) · [호환성](./reference/compatibility.md)

### 왜 X 모듈은 없나요? {#why-isnt-there-x-module}

[모듈 맵](./titan/modules/module-map.mdx)에 배포된 통합 모듈과 각 모듈의 역할이 나열되어 있습니다. 애플리케이션에 특화된 기능이 필요하다면 해당 프로바이더, 의존성 및 수명 주기를 Titan 모듈로 선언하세요. [모듈 작성하기](./titan/modules-system/authoring-modules.md)

### Bun이나 Deno를 사용할 수 있나요? {#can-i-use-bun-or-deno}

Omnitron 데몬은 Node.js에서 실행됩니다. 일부 라이브러리 패키지는 Bun과 Deno에서도 선별된 API를 테스트합니다. 애플리케이션이 임포트하는 패키지와 런타임 조합을 확인하세요. [크로스 런타임 지원 범위](./testing/cross-runtime.md) · [호환성](./reference/compatibility.md)

### 요금제 및 라이선스는 어떻게 되나요? {#how-does-pricing--licensing-work}

공개 Omnitron 리포지토리는 MIT 라이선스를 따릅니다. 이 라이선스는 코드의 사용 및 배포 조건을 부여합니다. 호스팅, 도메인 및 사용자가 활성화하는 외부 서비스에는 별도의 비용이 발생합니다. [라이선스](https://github.com/omnitron-dev/omni/blob/v0.4.45/LICENSE)

### 언제 이 스택을 사용하지 말아야 하나요? {#when-should-i-not-use-this-stack}

프로젝트에 필요한 패키지만 선택하여 사용하세요. Lumen은 일반 웹 호스트에 정적 사이트를 배포할 수 있습니다. Xec은 단일 자동화 작업을 독립적으로 실행할 수 있습니다. 브라우저는 React 없이 `netron-browser`를 통해 Netron을 호출할 수 있습니다. 슈퍼바이저(supervisor)는 프로세스와 인프라를 위한 영속적인 컨트롤 플레인이 필요할 때 적합합니다. [Lumen 사용 사례](./lumen/use-cases.md) · [프로젝트 스타터](./omnitron/projects.md#choose-a-project) · [호환성](./reference/compatibility.md)

## 문제 해결 {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

컨테이너가 `X` 토큰에 대한 프로바이더를 찾지 못했습니다. 원인은 다음과 같습니다:

| 원인 | 해결 방법 |
| ----- | --- |
| 모듈을 임포트하지 않음 | 상위 모듈의 `imports: [...]`에 추가합니다 |
| 프로바이더 누락 | `providers: [...]`에 `{provide: TOKEN, useClass: ...}`를 추가합니다 |
| 순환 의존성 | 의존성 경로를 점검하고 공유 프로바이더를 분리하거나 명시적인 경계를 도입합니다 |
| `@omnitron-dev/titan` 버전이 두 개 설치됨 | `pnpm why @omnitron-dev/titan` — 하나의 해석된 버전만 보고되어야 합니다 |
| 잘못된 모듈 참조 (예: 서비스는 `Bar`에 있는데 `Foo` 앱을 임포트한 경우) | `app.resolve(TOKEN)`으로 내부를 확인한 뒤 선언 위치를 추적합니다 |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Omnitron의 module-worker 모드로 앱을 실행할 때 이 오류가 표시됩니다:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

원인: 앱에 고정된 `@omnitron-dev/titan` 버전이 데몬과 다르거나, **또는** 워크스페이스의 병렬 `node_modules`가 서로 다른 버전으로 해석되고 있습니다.

해결 방법: `pnpm dedupe`를 실행한 다음 `pnpm why @omnitron-dev/titan`을 실행하여 하나의 해석된 버전만 반환되는지 확인합니다. 그렇지 않다면 패키지 전반의 peer-dependency 범위를 맞춥니다.

### 앱은 부팅되지만 첫 번째 요청에서 응답이 멈추는 경우 {#app-boots-but-first-request-hangs}

무거운 서비스가 아직 초기화되지 않았을 가능성이 큽니다. `afterCreate`에서 즉시 로드(eager-load)하세요:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

[모범 사례 / 무거운 서비스 즉시 로드](./omnitron/best-practices.md#eager-loading-heavy-services)를 참고하세요.

### 개발 환경에서 워처가 계속 트리거되는 경우 {#watcher-fires-constantly-in-dev}

먼저 어떤 워처인지 확인합니다. 부트스트랩 애플리케이션은 esbuild의 임포트 그래프를 사용하고, 커맨드 기반 애플리케이션은 파일시스템 워처를 사용합니다. 테스트 파일, 의존성 및 생성된 출력 디렉터리(`node_modules`, `dist`, `.turbo`, `coverage`, `.next` 포함)는 기본적으로 파일시스템 워처에서 무시됩니다.

추가 무시 항목은 glob 표현식이 아니라 **경로 세그먼트(path segments)**입니다:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**`는 사용하지 마세요. 일치하는 세그먼트가 아닙니다. 로그에서 변경된 경로를 확인하고, 부트스트랩 애플리케이션의 외부 패키지에서 생성된 출력을 감시하는 대신 중복된 워처를 제거하세요. [공유 워크스페이스 개발](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)을 참고하세요.

### 부트스트랩 정의를 읽는 동안 소스 워크스페이스 패키지가 실패하는 경우 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

소스를 내보내는(source-exporting) 패키지가 TypeScript로만 존재하는 형제 `.js` 모듈을 임포트하는 경우, 일반 Node 로딩만으로는 충분하지 않습니다. 정의 리더(definition reader)는 해당 워크스페이스 그래프를 애플리케이션 번들러와 동일한 정책으로 컴파일해야 합니다. 데코레이터와 매개변수 프로퍼티 역시 컴파일이 필요하므로, 임포트 확장자만 변경해서는 해당 계약을 해결할 수 없습니다.

`omnitron backend status`로 활성 소유자(owner)와 백엔드를 모두 확인하세요. 백엔드 핸드오프는 소유자의 로드된 코드를 유지합니다. 워크로드를 시작하기 전에 정확한 소유자 런타임과 개발 소스 경로를 대조 검증하고, 필요한 소유자 교체는 구체적인 일시 중지 및 롤백 계획 하에 진행하세요. 백엔드 소스 감시가 활성화되어 있다고 간주한 채 소스 디렉터리에 JavaScript 파일을 복사하거나 고정 릴리스로 대체하지 마세요.

### "Daemon already running" {#daemon-already-running}

`omnitron backend status`와 `omnitron status`를 실행하여 서비스 중인 백엔드, 소유자, 실행 중인 애플리케이션을 확인합니다. 재시작 후에는 프로세스 식별자만으로 소유권을 확정할 수 없습니다. 중단된 런타임 업데이트의 경우 `omnitron runtime update status`로 저장된 계획을 확인하세요. 해당 영수증(receipt)에서 지원되는 복구 작업을 확인할 수 있습니다. [데몬 수명 주기](./omnitron/daemon.md) · [런타임 업데이트](./omnitron/cli.md#local-runtime-updates)

### 하트비트 / 디스커버리 플래핑(flapping) {#heartbeat--discovery-flapping}

손실을 보고한 계층을 확인합니다. `omnitron node check`는 등록된 노드 연결을 테스트합니다. Titan Discovery를 사용하는 애플리케이션은 레지스트리에서 자체 하트비트와 TTL을 유지합니다. 임계값을 변경하기 전에 실제 하트비트 간격, 레지스트리 지연 시간, 설정된 TTL을 먼저 비교하세요. [Discovery TTL 튜닝](./titan/modules/discovery.mdx#ttl-tuning-guide)

### "broken anchor" 오류로 빌드가 실패하는 경우 {#build-fails-with-broken-anchor}

Lumen Markdown 링크는 제목에서 파생된 제목 앵커 ID를 사용합니다. 제목이 `## Some long heading`인데 `#someAnchor`로 링크하면 실제 앵커는 `#some-long-heading`이 됩니다.

해결 방법: 자동 생성된 슬러그에 맞춥니다. 빌드를 실행하면 경고 메시지에 해석된 경로가 표시됩니다.

### React 컴포넌트가 너무 자주 리렌더링되는 경우 {#react-component-re-renders-too-often}

먼저 브라우저의 Network 패널을 사용해 React 렌더링과 네트워크 요청을 구분합니다. Netron React는 서비스, 메서드, 직렬화된 인자로부터 캐시 키를 파생합니다. 동일한 값을 담은 새로 할당된 배열도 여전히 같은 쿼리로 식별될 수 있습니다.

요청이 반복된다면 키, 컴포넌트 리마운트, `staleTime`, 무효화(invalidation) 및 리페치(refetch) 설정을 확인하세요. 키와 요청 횟수가 안정적이라면 React 프로파일러를 사용해 변경된 상태나 상위 컴포넌트 렌더링을 찾으세요. [쿼리 캐시 및 리페치 옵션](./frontend/netron/caching.md#cache-key)

### 서버 변경 후 TypeScript "Type X is not assignable to type Y" 오류가 발생하는 경우 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

호출자의 인자와 반환 타입을 새 서비스 선언과 비교하세요. 의도한 계약에 맞게 컨슈머와 테스트를 업데이트합니다. 클라이언트와 서버를 별도로 배포하는 경우, 새 형태를 요구하기 전에 호환 가능한 전환 단계를 먼저 도입하세요. [서비스 계약](./titan/netron/services.md)

### 미들웨어에서 "Maximum call stack exceeded" 오류가 발생하는 경우 {#maximum-call-stack-exceeded-in-middleware}

재귀 미들웨어 문제입니다. 보통 `next()`를 호출하는 미들웨어가 동일한 미들웨어로 다시 진입할 때(가드 누락, 무한 재시도) 발생합니다.

해결 방법: 재시도 횟수를 제한하고, 호출당 `next()`가 정확히 한 번만 호출되도록 합니다.

### 배포 후 웹 앱에서 ChunkLoadError가 표시되는 경우 {#webapp-shows-chunkloaderror-after-deploy}

사용자 브라우저에 캐시된 이전 HTML이 이전 빌드에서 삭제된 JS 청크를 가져오려고 시도할 때 발생합니다.

해결 방법(두 가지를 함께 적용):
1. **릴리스 간 이전 해시 청크를 온라인 상태로 유지합니다:** `omnitron --json fleet publish-assets`(또는 `carryPreviousBuildForward` / `publishLocalAssets` — [불변 정적 에셋 풀](./omnitron/releases.md#immutable-static-asset-pools) 참고)를 통해 이전 빌드 에셋을 호스트의 불변 정적 에셋 풀로 이월하고, 누락된 에셋에 대해서는 SPA HTML 폴백 대신 `Cache-Control: no-store`와 함께 실제 `404`를 반환합니다.
2. **브라우저에서 깔끔하게 복구합니다:** Prism의 `useUpdateMonitor` / `isChunkLoadError`(또는 전역 `error`/`unhandledrejection` 리스너)를 사용하여 활성 번들이 대체되었을 때 세션당 한 번 페이지를 새로고침하도록 합니다.

### 호스트 인그레스가 `recoveryPending` 상태에 멈추거나 세대 충돌이 발생한 경우 {#host-ingress-recovery-pending}

중단된 `omnitron infra ingress apply`, `remove` 또는 `takeover` 작업이 영속적인 게시 저널(publication journal)을 남겼거나, apply를 실행하기 전에 다른 운영자가 호스트 인그레스 세대(generation)를 증가시킨 경우입니다.

- 먼저 상태를 점검합니다: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- 충돌이나 리로드 실패 후 `recoveryPending`이 true라면, 배포를 다시 시도하기 전에 `omnitron --json infra ingress recover`로 저널을 명시적으로 조정(reconcile)합니다.
- 세대 충돌이 발생하면 상태를 다시 읽고, 새 `expectedGeneration`으로 `infra ingress validate`를 재실행한 뒤, 본인의 `(project, stack, app)` 소유자 매니페스트만 적용합니다. [호스트 소유 퍼블릭 인그레스](./omnitron/infrastructure.md#host-owned-public-ingress)를 참고하세요.

### 중단 후 백엔드 업그레이드 또는 로컬 게이트웨이 리로드가 차단된 경우 {#backend-upgrade-recovery}

- 후보 백엔드가 인증서를 게시한 후 실패했거나 `unconfirmed` 보류 상태로 종료된 경우, `omnitron backend installation --recovery`와 `omnitron backend recover <checkpoint> --certified-candidate --check`(또는 `omnitron backend recover --current-state --check`)로 복구 계획을 점검한 뒤 일치하는 검토 다이제스트(`--review <digest>`)만 적용합니다. [백엔드 핸드오프](./omnitron/backend-handoff.md)를 참고하세요.
- 로컬 Docker 재시작으로 게이트웨이 업스트림 연결이 끊어진 경우, `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`로 검증하고 리로드합니다.

### 개발 환경 부팅 시 Redis "ECONNREFUSED" 오류가 발생하는 경우 {#redis-econnrefused-on-dev-boot}

인프라 컨테이너가 실행되고 있지 않습니다. 다음 중 하나를 실행하세요:

- `omnitron up` (인프라를 자동으로 프로비저닝합니다).
- `omnitron infra up` (인프라만 시작합니다).
- `omnitron infra status` (별칭 `ps`)로 상태를 확인합니다.

### 데이터베이스 마이그레이션이 잠긴 경우 {#database-migration-locked}

러너가 마이그레이션 잠금을 획득하지 못했습니다. 이미 진행 중인 배포를 확인하고 동일한 데이터베이스의 마이그레이션 상태를 점검하세요. PostgreSQL에서는 `pg_locks`로 권고 잠금(advisory lock) 보유자를 확인하고 `pg_stat_activity`로 해당 세션을 식별합니다. 세션 수준 권고 잠금은 보유 중인 연결이 종료될 때 해제됩니다. `pg_advisory_unlock_all()`은 이를 호출한 세션에만 영향을 미칩니다.

활성 마이그레이션이 완료될 때까지 기다리거나 해당 배포 소유자의 복구 절차를 따르세요. 보유자가 작업을 마친 후 다시 시도하기 전에 마이그레이션 이력과 체크섬을 검증하세요. [Omnitron 마이그레이션](./omnitron/migrations.md) · [PostgreSQL advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

헬스 엔드포인트가 `health.timeout`(기본값 5초)보다 오래 걸립니다.

원인:
- 프로브가 실제 DB 쿼리를 실행함 — 캐시된 헬스 요약을 사용해야 합니다.
- 하나의 인디케이터가 멈춤 — `omnitron health-check <app>`을 실행해 프로브별 상세 보고서를 확인하고 느린 인디케이터를 찾습니다.

해결 방법: 헬스 결과를 사전 캐시하고, 인디케이터별 타임아웃을 설정합니다.

### 방금 로그인했는데 "JWT expired" 오류가 발생하는 경우 {#jwt-expired-but-i-just-signed-in}

검증기(verifier)의 시각을 발급 서비스와 비교하고, 토큰의 만료 시각 및 유효 시작 클레임을 설정된 시계 오차 허용치(skew tolerance)와 대조하세요. 토큰은 애플리케이션의 신뢰할 수 있는 도구 내에서 유지하세요. 먼저 시계 드리프트(clock drift)를 교정한 다음 액세스 토큰 수명과 리프레시 처리를 검토하세요. [토큰 발급 및 순환](./auth/token-issuance.md)

### CLI 명령어가 아무것도 반환하지 않는 경우 {#cli-command-returns-nothing}

원시 출력을 보려면 `--json`을 사용하세요. 대부분의 명령어는 표시할 내용이 없으면 출력을 생략합니다.

```bash
omnitron --json status
```

### 풀 리퀘스트가 관련 없는 테스트로 CI에서 실패하는 경우 {#pull-request-fails-ci-on-unrelated-test}

테스트 간에 공유되는 상태가 있는지 확인하세요. 흔한 원인은 다음과 같습니다:
- `vi.useFakeTimers()`가 복원되지 않음 — 다음 테스트로 누수됩니다.
- 싱글턴 목(mock) 상태 — `beforeEach`에서 `vi.clearAllMocks()`를 호출하세요.
- 롤백되지 않은 테스트에서 남은 DB 행.
- `tmp/` 외부에 기록된 파일시스템 쓰기 작업.

실패한 테스트를 단독으로 실행해 보세요: `vitest run path/to/file.test.ts -t 'test name'`.

## 다음으로 확인할 곳 {#where-to-look-next}

위의 질문으로 해결되지 않았다면 다음을 참고하세요:

| 증상 | 페이지 |
| ------- | ---- |
| 모듈별 이슈 | 해당 모듈 페이지 → "Anti-patterns" 섹션 |
| RPC / 와이어 이슈 | [Netron 트랜스포트](./frontend/netron/transports.md) + [오류](./frontend/netron/errors.md) |
| 인증 이슈 | [인증 및 RBAC](./omnitron/auth-rbac.md) |
| 데몬이 시작되지 않음 | [데몬](./omnitron/daemon.md) |
| 테스트 이슈 | [테스트](./testing/index.md) |
| 느림 / 높은 CPU 사용량 | [관측성](./omnitron/observability.md) |
| 인프라 (Postgres/Redis) | [인프라](./omnitron/infrastructure.md) |
| 컴포넌트 렌더링 오류 | [Prism 컴포넌트](./frontend/prism/components.md) |
| 수정 사항에 기여하고 싶은 경우 | [기여하기](./community/contributing.md) |

## 관련 문서 {#see-also}

- [비교](./comparison.md) — "왜 이 스택인가"에 대한 배경
- [모범 사례](./omnitron/best-practices.md) — 위 문제 대부분을 예방하는 패턴
- [아키텍처](./foundations/architecture.md) — 각 계층이 구성되는 방식
