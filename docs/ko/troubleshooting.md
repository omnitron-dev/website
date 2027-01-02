---
sidebar_position: 4
id: "ko/troubleshooting"
slug: "/ko/docs/troubleshooting"
title: "자주 묻는 질문(FAQ) 및 문제 해결"
description: "스택 전반에서 자주 묻는 질문과 흔히 겪는 문제 해결 방법입니다."
locale: "ko"
canonicalId: "troubleshooting"
canonicalSha256: "ac0d472ed150c198"
---

# 자주 묻는 질문(FAQ) 및 문제 해결 {#faq-troubleshooting}

`E401` 오류, 패키지 버전 누락, lockfile 무결성 오류 또는 최소 릴리스 경과 시간(minimum release age) 오류가 발생한 경우 [레지스트리 진단](./getting-started/package-registry.md#troubleshooting)부터 확인하십시오.

가장 자주 제기되는 질문과 오류들입니다. 각 모듈별
페이지마다 "안티패턴" 섹션이 있으며, 이 페이지에서는
여러 영역에 공통으로 해당하는 내용을 모아 정리합니다.

## 자주 묻는 질문(FAQ) {#faq}

### 왜 데코레이터를 사용합니까? {#why-decorators}

Titan은 TypeScript 데코레이터에서 서비스, 모듈 및 주입 선언을 읽습니다. 배포된 구성을 사용하려면 `experimentalDecorators`와 `emitDecoratorMetadata`를 활성화하고, 부트스트랩하기 전에 `reflect-metadata`를 임포트하십시오. 런타임에서는 명시적 토큰으로 인터페이스를 식별합니다. [빠른 시작](./getting-started/quickstart.md) · [의존성 주입](./titan/di/overview.md)

### 왜 자체 DI 컨테이너(Nexus)를 사용합니까? {#why-a-custom-di-container-nexus}

Nexus는 Titan 내부의 프로바이더를 관리합니다. 토큰은 리졸브할 대상을 식별하고, 프로바이더는 인스턴스를 생성하는 방법을 정의하며, 스코프는 인스턴스의 수명을 제어합니다. 데이터베이스 풀은 애플리케이션 수명 동안 유지되는 반면, 요청 컨텍스트는 단일 호출에만 속합니다. [프로바이더 선언](./titan/di/providers.md) · [스코프](./titan/di/scopes.md)

### 왜 전송 포맷으로 JSON 대신 MessagePack을 사용합니까? {#why-messagepack-over-json-for-the-wire}

Netron의 바이너리 프로토콜은 MessagePack을 사용합니다. 단순한 숫자, 문자열, 객체 또는 배열 이상의 값을 표현해야 할 때는 양쪽 끝단이 확장 타입에 대해 합의해야 합니다. Titan은 `Date`, `Map`, `BigInt` 같은 값에 대한 코덱을 등록합니다. 인코딩된 크기는 실제 메시지에 따라 달라집니다. [전송 타입 및 확장 코드](./titan/netron/serialization.md)

### 왜 앱별 사이드카가 아니라 단일 데몬을 사용합니까? {#why-one-daemon-not-per-app-sidecars}

각 노드는 등록된 애플리케이션을 위해 하나의 컨트롤 플레인을 노출합니다. CLI와 Console은 Netron을 사용하여 상태를 조회하고 수명 주기 작업을 요청합니다. 상주 실행 방식에서는 owner가 애플리케이션 프로세스를 유지하고 guardian이 백엔드를 감독합니다. 이를 통해 백엔드를 교체하더라도 실행 중인 애플리케이션을 그대로 보존할 수 있습니다. [그림으로 보는 노드 아키텍처](./omnitron/architecture.md) · [백엔드 교체](./omnitron/backend-handoff.md)

### 왜 모노레포입니까? {#why-monorepo}

워크스페이스를 사용하면 유지 관리자가 서비스 계약, 해당 클라이언트 및 테스트를 한꺼번에 변경할 수 있습니다. 별도의 저장소에 있는 애플리케이션은 공유 타입을 패키지로 배포할 수 있습니다. 어느 구조를 선택하든 클라이언트와 서버가 독립적으로 배포되는 경우에는 호환성 계획이 여전히 필요합니다. [워크스페이스 구조](./foundations/monorepo.md)

### Titan은 프로덕션 환경에 사용할 수 있습니까? {#is-titan-production-ready}

애플리케이션이 의존하는 경로들을 직접 평가해 보십시오. 대표적인 부하 조건에서 시작, 정상 종료(graceful shutdown), 의존성 실패, 마이그레이션 및 복구 동작을 검증하십시오. 준비 상태 가이드에 점검 항목이 정리되어 있으며, 호환성 페이지에서 지원되는 런타임을 확인할 수 있습니다. [프로덕션 준비 상태](./deployment/production-readiness.md) · [호환성](./reference/compatibility.md)

### 왜 X 모듈이 없습니까? {#why-isnt-there-x-module}

[모듈 맵](./titan/modules/module-map.mdx)에는 배포된 통합 모듈과 각각의 책임이 나열되어 있습니다. 애플리케이션 고유 기능이 필요한 경우 해당 프로바이더, 의존성 및 수명 주기를 Titan 모듈로 선언하십시오. [모듈 작성하기](./titan/modules-system/authoring-modules.md)

### Bun이나 Deno를 사용할 수 있습니까? {#can-i-use-bun-or-deno}

Omnitron 데몬은 Node.js에서 실행됩니다. 일부 라이브러리 패키지는 Bun과 Deno에서도 선별된 API를 테스트합니다. 애플리케이션이 임포트하는 패키지와 런타임 조합을 확인하십시오. [크로스 런타임 지원 범위](./testing/cross-runtime.md) · [호환성](./reference/compatibility.md)

### 가격 및 라이선스는 어떻게 됩니까? {#how-does-pricing--licensing-work}

공개 Omnitron 저장소는 MIT 라이선스가 적용되어 있습니다. 해당 라이선스는 코드의 사용 및 배포 조건을 규정합니다. 호스팅, 도메인 및 활성화하는 외부 서비스 비용은 별도입니다. [라이선스](https://github.com/omnitron-dev/omni/blob/v0.4.47/LICENSE)

### 언제 이 스택을 사용하지 말아야 합니까? {#when-should-i-not-use-this-stack}

프로젝트에 필요한 패키지만 선택하십시오. Lumen은 일반 웹 호스트에 정적 사이트를 배포할 수 있습니다. Xec은 단일 자동화 작업을 독립적으로 실행할 수 있습니다. 브라우저는 React 없이도 `netron-browser`를 통해 Netron을 호출할 수 있습니다. 슈퍼바이저는 프로세스와 인프라를 위한 영구적인 컨트롤 플레인이 필요할 때 적합합니다. [Lumen 사용 사례](./lumen/use-cases.md) · [프로젝트 스타터](./omnitron/projects.md#choose-a-project) · [호환성](./reference/compatibility.md)

## 문제 해결 {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

컨테이너가 토큰 `X`에 대한 프로바이더를 찾지 못했습니다. 원인은 다음과 같습니다:

| 원인 | 해결 방법 |
| ---- | --------- |
| 모듈을 가져오지 않음 | 상위 모듈의 `imports: [...]`에 추가합니다 |
| 프로바이더 누락 | `providers: [...]`에 `{provide: TOKEN, useClass: ...}`를 추가합니다 |
| 순환 의존성 | 의존성 경로를 점검하고 공유 프로바이더를 분리하거나 명시적 경계를 도입합니다 |
| 두 개의 `@omnitron-dev/titan` 버전이 설치됨 | `pnpm why @omnitron-dev/titan`을 실행하여 단일 버전으로 해석되는지 확인합니다 |
| 잘못된 모듈 참조(예: 서비스가 `Bar`에 있는데 `Foo` 앱을 가져온 경우) | `app.resolve(TOKEN)`으로 내부 상태를 확인한 뒤 선언 위치를 추적합니다 |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Omnitron의 module-worker 모드로 앱을 실행할 때 이 오류가 표시됩니다:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

원인: 앱이 데몬과 다른 `@omnitron-dev/titan` 버전을 고정했거나, 워크스페이스에 병렬 `node_modules`가 있어 서로 다르게 해석된 경우입니다.

해결 방법: `pnpm dedupe`를 실행한 뒤 `pnpm why @omnitron-dev/titan`을 실행하여 단일 버전으로 해석되는지 확인합니다. 그렇지 않다면 패키지 간 peer-dependency 범위를 맞춥니다.

### 앱은 부팅되지만 첫 요청이 멈춤 {#app-boots-but-first-request-hangs}

무거운 서비스가 아직 초기화되지 않았을 가능성이 큽니다. `afterCreate`에서 즉시 로딩(eager-load)하세요:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

[모범 사례 / 무거운 서비스의 즉시 로딩](./omnitron/best-practices.md#eager-loading-heavy-services)을 참고하세요.

### 개발 중 워처(Watcher)가 계속 실행됨 {#watcher-fires-constantly-in-dev}

먼저 어떤 워처인지 확인하세요. Bootstrap 애플리케이션은 esbuild의 import 그래프를 사용하고, 명령 기반 애플리케이션은 파일 시스템 워처를 사용합니다. 테스트 파일, 의존성, 생성된 출력 디렉터리(`node_modules`, `dist`, `.turbo`, `coverage`, `.next` 포함)는 기본적으로 파일 시스템 워처에서 무시됩니다.

추가로 지정하는 무시 항목은 glob 표현식이 아니라 **경로 세그먼트**입니다:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**`를 사용하지 마세요. 이는 일치하는 세그먼트가 아닙니다. 로그에서 변경된 경로를 확인하고, bootstrap 애플리케이션의 외부 패키지에서 생성된 출력을 감시하는 대신 중복된 워처를 제거하세요. [공유 워크스페이스 개발](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)을 참고하세요.

### Bootstrap 정의를 읽는 동안 소스 워크스페이스 패키지가 실패함 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

소스를 내보내는 패키지가 TypeScript로만 존재하는 형제 `.js` 모듈을 가져오는 경우, 일반 Node 로딩만으로는 충분하지 않습니다. 정의 리더(definition reader)는 애플리케이션 번들러와 동일한 정책으로 해당 워크스페이스 그래프를 컴파일해야 합니다. 데코레이터와 파라미터 프로퍼티 역시 컴파일이 필요하므로, 단순히 import 확장자만 변경해서는 이 계약을 해결할 수 없습니다.

`omnitron backend status`로 백엔드뿐만 아니라 활성 오너(owner)도 함께 확인하세요. 백엔드 핸드오프는 오너가 로드한 코드를 그대로 유지합니다. 워크로드를 시작하기 전에 정확한 오너 런타임과 개발 소스 경로가 일치하는지 검증하고, 오너 교체가 필요한 경우에는 구체적인 일시 중지 및 롤백 계획을 마련해 두세요. 백엔드 소스 감시가 활성화되었다고 하면서 소스 디렉터리에 JavaScript 파일을 복사하거나 고정 릴리스로 대체하지 마세요.

### "Daemon already running" {#daemon-already-running}

`omnitron backend status`와 `omnitron status`를 실행해 현재 서빙 중인 백엔드, 오너 및 실행 중인 애플리케이션을 확인하세요. 재시작 후에는 프로세스 식별자만으로 소유권을 확정할 수 없습니다. 중단된 런타임 업데이트의 경우 `omnitron runtime update status`로 저장된 계획을 확인하세요. 해당 영수증(receipt)에서 지원하는 복구 작업을 확인할 수 있습니다. [데몬 수명 주기](./omnitron/daemon.md) · [런타임 업데이트](./omnitron/cli.md#local-runtime-updates)

### 하트비트 / 디스커버리 플래핑 {#heartbeat--discovery-flapping}

손실을 보고한 레이어를 먼저 파악하세요. `omnitron node check`는 등록된 노드 연결을 테스트합니다. Titan Discovery를 사용하는 애플리케이션은 레지스트리에서 자체 하트비트와 TTL을 유지합니다. 임계값을 변경하기 전에 실제 하트비트 간격, 레지스트리 지연 시간, 구성된 TTL을 먼저 비교하세요. [Discovery TTL 튜닝](./titan/modules/discovery.mdx#ttl-tuning-guide)

### "broken anchor"로 빌드가 실패함 {#build-fails-with-broken-anchor}

Lumen Markdown 링크는 제목에서 파생된 제목 앵커 ID를 사용합니다. 제목이 `## Some long heading`인데 `#someAnchor`로 링크하면 실제 앵커는 `#some-long-heading`입니다.

해결 방법: 자동 생성된 슬러그와 일치시키세요. 빌드를 실행하면 경고 메시지에 해석된 경로가 표시됩니다.

### React 컴포넌트가 너무 자주 다시 렌더링됨 {#react-component-re-renders-too-often}

먼저 브라우저의 Network 패널을 사용해 React 렌더링과 네트워크 요청을 구분하세요. Netron React는 서비스, 메서드 및 직렬화된 인자로부터 캐시 키를 파생합니다. 동일한 값을 담은 새로 할당된 배열이라도 여전히 같은 쿼리로 식별될 수 있습니다.

요청이 반복된다면 키, 컴포넌트 재마운트, `staleTime`, 무효화 및 refetch 설정을 확인하세요. 키와 요청 횟수가 안정적이라면 React 프로파일러를 사용해 변경된 상태나 상위 렌더를 찾으세요. [쿼리 캐시 및 refetch 옵션](./frontend/netron/caching.md#cache-key)

### 서버 변경 후 TypeScript "Type X is not assignable to type Y" 오류 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

호출 측의 인자와 반환 타입을 새로운 서비스 선언과 비교하세요. 의도된 계약에 맞춰 소비 코드와 테스트를 업데이트합니다. 클라이언트와 서버가 별도로 배포된다면 새로운 형태를 요구하기 전에 호환되는 전환 단계를 먼저 도입하세요. [서비스 계약](./titan/netron/services.md)

### 미들웨어에서 "Maximum call stack exceeded" 오류 {#maximum-call-stack-exceeded-in-middleware}

재귀 미들웨어 문제입니다. 보통 `next()`를 호출하는 미들웨어가 동일한 미들웨어로 다시 진입할 때(가드 누락, 무한 재시도) 발생합니다.

해결 방법: 재시도 횟수를 제한하고, 호출당 `next()`가 정확히 한 번만 호출되도록 보장하세요.

### 배포 후 웹앱에 ChunkLoadError가 표시됨 {#webapp-shows-chunkloaderror-after-deploy}

사용자 브라우저에 캐시된 이전 HTML이 이전 빌드의 삭제된 JS 청크를 가져오려고 시도할 때 발생합니다.

해결 방법(두 가지를 함께 적용하세요):
1. **릴리스 간 이전 해시 청크를 온라인 상태로 유지:** `omnitron --json fleet publish-assets`(또는 `carryPreviousBuildForward` / `publishLocalAssets` — [불변 정적 에셋 풀](./omnitron/releases.md#immutable-static-asset-pools) 참고)를 통해 이전 빌드 에셋을 호스트의 불변 정적 에셋 풀로 이어서 유지하고, 누락된 에셋에는 SPA HTML 폴백 대신 `Cache-Control: no-store`가 포함된 실제 `404`를 반환하세요.
2. **브라우저에서 깔끔하게 복구:** Prism의 `useUpdateMonitor` / `isChunkLoadError`(또는 전역 `error`/`unhandledrejection` 리스너)를 사용해 활성 번들이 대체되었을 때 세션당 한 번 페이지를 새로고침하세요.

### 호스트 인그레스가 `recoveryPending` 또는 세대(generation) 충돌 상태에서 멈춤 {#host-ingress-recovery-pending}

중단된 `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` 또는 `remove` 작업이 지속성 게시 저널(publication journal)을 남겼거나, 내 적용이 실행되기 전에 다른 운영자가 호스트 인그레스 세대를 먼저 올린 경우입니다.

- 먼저 상태 확인: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- 크래시나 리로드 실패 이후 `recoveryPending`이 true인 경우, 배포를 재시도하기 전에 `omnitron --json infra ingress recover`로 저널을 명시적으로 조정(reconcile)하세요.
- 세대 충돌 시에는 상태를 다시 읽고, 새 `expectedGeneration`으로 `infra ingress validate`를 다시 실행한 뒤, 본인의 `(project, stack, app)` 오너 매니페스트만 적용하세요. [호스트 소유 공용 인그레스](./omnitron/infrastructure.md#host-owned-public-ingress)를 참고하세요.

### 중단 후 백엔드 업그레이드 또는 로컬 게이트웨이 리로드가 차단됨 {#backend-upgrade-recovery}

- 후보 백엔드가 인증서를 게시한 후 실패했거나 `unconfirmed` 보류 상태로 종료된 경우, `omnitron backend installation --recovery`와 `omnitron backend recover <checkpoint> --certified-candidate --check`(또는 `omnitron backend recover --current-state --check`)로 복구 계획을 점검한 다음 일치하는 리뷰 다이제스트(`--review <digest>`)만 적용하세요. [백엔드 핸드오프](./omnitron/backend-handoff.md)를 참고하세요.
- 로컬 Docker 재시작으로 게이트웨이 업스트림 연결이 끊어진 경우, `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`로 검증하고 다시 로드하세요.

### 개발 환경 부팅 시 Redis "ECONNREFUSED" 오류 {#redis-econnrefused-on-dev-boot}

인프라 컨테이너가 실행되지 않은 상태입니다. 다음 중 하나를 수행하세요:

- `omnitron up` (인프라를 자동으로 프로비저닝합니다).
- `omnitron infra up` (인프라만 실행합니다).
- `omnitron infra status` (별칭 `ps`)로 상태를 확인합니다.

### 데이터베이스 마이그레이션 잠김 {#database-migration-locked}

러너가 마이그레이션 잠금을 획득하지 못했습니다. 이미 진행 중인 배포를 확인하고 동일한 데이터베이스의 마이그레이션 상태를 점검하세요. PostgreSQL에서는 `pg_locks`로 advisory lock 보유자를, `pg_stat_activity`로 해당 세션을 확인할 수 있습니다. 세션 수준 advisory lock은 보유 중인 연결이 종료되면 해제됩니다. `pg_advisory_unlock_all()`은 이를 호출한 세션에만 영향을 미칩니다.

진행 중인 마이그레이션이 완료되기를 기다리거나 소유 배포의 복구 절차를 따르세요. 보유자가 작업을 마친 후에는 재시도하기 전에 마이그레이션 이력과 체크섬을 검증하세요. [Omnitron 마이그레이션](./omnitron/migrations.md) · [PostgreSQL advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

헬스 엔드포인트 응답 시간이 `health.timeout`(기본값 5초)을 초과했습니다.

원인:
- 프로브가 실제 DB 쿼리를 실행함 — 캐시된 헬스 요약을 사용해야 합니다.
- 특정 인디케이터 하나가 멈춤 — `omnitron health-check <app>`을 실행해 프로브별 상세 보고서를 확인하고 느린 인디케이터를 찾으세요.

해결 방법: 헬스 결과를 미리 캐싱하고, 인디케이터별 타임아웃을 설정하세요.

### 방금 로그인했는데 "JWT expired" 오류가 발생함 {#jwt-expired-but-i-just-signed-in}

검증기(verifier)의 시각을 발급 서비스와 대조하고, 토큰의 만료 시각 및 유효 시작 클레임을 구성된 스큐 허용 오차(skew tolerance)와 비교하세요. 토큰은 애플리케이션의 신뢰할 수 있는 도구 내부에 보관하세요. 먼저 시계 오차(clock drift)를 교정한 다음, 액세스 토큰 수명과 갱신 처리를 점검하세요. [토큰 발급 및 순환](./auth/token-issuance.md)

### CLI 명령이 아무것도 반환하지 않음 {#cli-command-returns-nothing}

원시 출력을 보려면 `--json`을 사용하세요. 대부분의 명령은 표시할 내용이 없으면 출력을 생략합니다.

```bash
omnitron --json status
```

### 풀 리퀘스트가 관련 없는 테스트에서 CI 실패 {#pull-request-fails-ci-on-unrelated-test}

테스트 간에 공유되는 상태가 있는지 확인하세요. 흔한 원인은 다음과 같습니다:
- `vi.useFakeTimers()`를 복원하지 않아 다음 테스트로 누수됨.
- 싱글턴 목(mock) 상태 — `beforeEach`에서 `vi.clearAllMocks()` 호출.
- 롤백되지 않은 테스트에서 남은 DB 행.
- `tmp/` 외부에 대한 파일 시스템 쓰기.

실패한 테스트를 격리하여 실행하세요: `vitest run path/to/file.test.ts -t 'test name'`.

## 다음으로 살펴볼 문서 {#where-to-look-next}

위의 질문으로 해결되지 않았다면 다음 문서를 확인하세요:

| 증상 | 페이지 |
| ---- | ------ |
| 모듈별 이슈 | 해당 모듈 페이지 → "Anti-patterns" 섹션 |
| RPC / 와이어 이슈 | [Netron 트랜스포트](./frontend/netron/transports.md) + [오류](./frontend/netron/errors.md) |
| 인증 이슈 | [Auth & RBAC](./omnitron/auth-rbac.md) |
| 데몬이 시작되지 않음 | [데몬](./omnitron/daemon.md) |
| 테스트 이슈 | [테스팅](./testing/index.md) |
| 속도 저하 / 높은 CPU 사용량 | [관측성](./omnitron/observability.md) |
| 인프라(Postgres/Redis) | [인프라](./omnitron/infrastructure.md) |
| 컴포넌트가 잘못 렌더링됨 | [Prism 컴포넌트](./frontend/prism/components.md) |
| 수정 사항을 기여하고 싶음 | [기여하기](./community/contributing.md) |

## 참고 {#see-also}

- [비교](./comparison.md) — "왜 이 스택인가"에 대한 배경
- [모범 사례](./omnitron/best-practices.md) — 위 문제 대부분을 예방하는 패턴
- [아키텍처](./foundations/architecture.md) — 각 레이어가 조합되는 방식
