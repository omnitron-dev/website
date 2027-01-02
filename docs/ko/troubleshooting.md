---
sidebar_position: 4
id: "ko/troubleshooting"
slug: "/ko/docs/troubleshooting"
title: "FAQ 및 문제 해결"
description: "스택 전반에서 자주 묻는 질문과 흔히 겪는 문제 해결 방법입니다."
locale: "ko"
canonicalId: "troubleshooting"
canonicalSha256: "40d98bd36f424760"
---

# FAQ 및 문제 해결 {#faq-troubleshooting}

`E401`, 누락된 패키지 버전, 락파일 무결성 또는 최소 릴리스 경과 시간 오류가 발생하는 경우 [레지스트리 진단](./getting-started/package-registry.md#troubleshooting)부터 확인하세요.

가장 자주 나오는 질문과 오류입니다. 모듈별 페이지에는 각각 "안티패턴(Anti-patterns)" 섹션이 있으며, 이 페이지에서는 여러 영역에 걸친 공통 내용을 다룹니다.

## FAQ {#faq}

### 왜 데코레이터를 사용하나요? {#why-decorators}

Titan은 TypeScript 데코레이터에서 서비스, 모듈, 주입 선언을 읽습니다. 배포된 설정을 사용하려면 `experimentalDecorators`와 `emitDecoratorMetadata`를 활성화하고 부트스트랩 전에 `reflect-metadata`를 임포트하세요. 명시적 토큰은 런타임에 인터페이스를 식별합니다. [빠른 시작](./getting-started/quickstart.md) · [의존성 주입](./titan/di/overview.md)

### 왜 커스텀 DI 컨테이너(Nexus)를 사용하나요? {#why-a-custom-di-container-nexus}

Nexus는 Titan 내부의 프로바이더를 관리합니다. 토큰은 무엇을 해석할지 식별하고, 프로바이더는 어떻게 생성할지 설명하며, 스코프는 인스턴스의 수명을 제어합니다. 데이터베이스 풀은 애플리케이션 수명 동안 유지될 수 있는 반면, 요청 컨텍스트는 단일 호출에만 속합니다. [프로바이더 선언](./titan/di/providers.md) · [스코프](./titan/di/scopes.md)

### 왜 와이어 프로토콜로 JSON 대신 MessagePack을 사용하나요? {#why-messagepack-over-json-for-the-wire}

Netron의 바이너리 프로토콜은 MessagePack을 사용합니다. 값이 단순한 숫자, 문자열, 객체 또는 배열 이상의 표현을 필요로 할 때 양쪽 끝단은 확장 타입에 대해 합의해야 합니다. Titan은 `Date`, `Map`, `BigInt` 같은 값에 대한 코덱을 등록합니다. 인코딩 크기는 실제 메시지에 따라 달라집니다. [와이어 타입 및 확장 코드](./titan/netron/serialization.md)

### 왜 앱별 사이드카 대신 단일 데몬을 사용하나요? {#why-one-daemon-not-per-app-sidecars}

각 노드는 등록된 애플리케이션을 위한 단일 제어 평면을 노출합니다. CLI와 Console은 Netron을 사용하여 상태를 읽고 수명 주기 작업을 요청합니다. 상주 실행(resident execution)을 사용하면 오너(owner)가 애플리케이션 프로세스를 보유하고 가디언(guardian)이 백엔드를 감독합니다. 이를 통해 백엔드를 교체하더라도 실행 중인 애플리케이션을 유지할 수 있습니다. [노드 아키텍처 도해](./omnitron/architecture.md) · [백엔드 교체](./omnitron/backend-handoff.md)

### 왜 모노레포를 사용하나요? {#why-monorepo}

워크스페이스를 통해 유지관리자는 서비스 계약, 클라이언트 및 해당 테스트를 함께 변경할 수 있습니다. 별도의 저장소에 있는 애플리케이션은 공유 타입을 패키지로 배포할 수 있습니다. 어느 구조를 선택하더라도 클라이언트와 서버가 독립적으로 배포되는 경우 호환성 계획이 필요합니다. [워크스페이스 구조](./foundations/monorepo.md)

### Titan은 프로덕션 환경에서 사용할 준비가 되었나요? {#is-titan-production-ready}

애플리케이션이 의존하는 경로를 평가하세요. 대표적인 부하 환경에서 시작, 정상 종료(graceful shutdown), 의존성 실패, 마이그레이션 및 복구를 검증하세요. 준비 상태 가이드에는 점검 항목이 나열되어 있으며, 호환성 페이지에서는 지원되는 런타임을 확인할 수 있습니다. [프로덕션 준비 상태](./deployment/production-readiness.md) · [호환성](./reference/compatibility.md)

### 왜 X 모듈이 없나요? {#why-isnt-there-x-module}

[모듈 맵](./titan/modules/module-map.mdx)에는 공개된 통합 모듈과 각각의 역할이 나열되어 있습니다. 애플리케이션에 특화된 기능이 필요하다면 해당 프로바이더, 의존성 및 수명 주기를 Titan 모듈로 선언하세요. [모듈 작성하기](./titan/modules-system/authoring-modules.md)

### Bun이나 Deno를 사용할 수 있나요? {#can-i-use-bun-or-deno}

Omnitron 데몬은 Node.js에서 실행됩니다. 일부 라이브러리 패키지는 Bun과 Deno에서도 선별된 API를 테스트합니다. 애플리케이션이 임포트하는 패키지와 런타임 조합을 확인하세요. [런타임 간 지원 범위](./testing/cross-runtime.md) · [호환성](./reference/compatibility.md)

### 가격 정책 및 라이선스는 어떻게 되나요? {#how-does-pricing--licensing-work}

공개 Omnitron 저장소는 MIT 라이선스로 배포됩니다. 이 라이선스는 코드의 사용 및 배포 조건을 부여합니다. 호스팅, 도메인 및 활성화하는 외부 서비스 비용은 별도입니다. [라이선스](https://github.com/omnitron-dev/omni/blob/v0.4.49/LICENSE)

### 이 스택을 사용하지 말아야 하는 경우는 언제인가요? {#when-should-i-not-use-this-stack}

프로젝트에 필요한 패키지만 선택하세요. Lumen은 정적 사이트를 일반 웹 호스트에 배포할 수 있습니다. Xec은 단일 자동화 작업을 독립적으로 실행할 수 있습니다. 브라우저는 React 없이 `netron-browser`를 통해 Netron을 호출할 수 있습니다. 슈퍼바이저(supervisor)는 프로세스와 인프라를 위한 영구적인 제어 평면이 필요할 때 적합합니다. [Lumen 활용 사례](./lumen/use-cases.md) · [프로젝트 스타터](./omnitron/projects.md#choose-a-project) · [호환성](./reference/compatibility.md)

## 문제 해결 {#troubleshooting}

### "Cannot resolve token X" (토큰 X를 해결할 수 없음) {#cannot-resolve-token-x}

컨테이너가 토큰 `X`에 대한 프로바이더를 찾지 못했습니다. 원인은 다음과 같습니다.

| 원인 | 해결 방법 |
| --- | --- |
| 모듈이 임포트되지 않음 | 상위 모듈의 `imports: [...]`에 해당 모듈을 추가합니다 |
| 프로바이더가 누락됨 | `providers: [...]`에 `{provide: TOKEN, useClass: ...}`를 추가합니다 |
| 순환 의존성 | 의존성 경로를 점검하고 공유 프로바이더를 추출하거나 명시적 경계를 도입합니다 |
| `@omnitron-dev/titan` 버전이 두 개 설치됨 | `pnpm why @omnitron-dev/titan`을 실행하여 단일 버전으로 해석되는지 확인합니다 |
| 잘못된 모듈 참조(예: 서비스가 `Bar`에 있는데 앱 `Foo`를 임포트함) | `app.resolve(TOKEN)`으로 내부를 확인한 뒤 선언 위치를 추적합니다 |

### "Container class identity mismatch" (컨테이너 클래스 식별자 불일치) {#container-class-identity-mismatch}

Omnitron의 모듈-워커(module-worker) 모드로 앱을 실행할 때 이 오류가 표시됩니다.

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

원인: 앱이 데몬과 다른 `@omnitron-dev/titan` 버전을 고정했거나, 워크스페이스에 병렬 `node_modules`가 있어 서로 다르게 해석되는 경우입니다.

해결 방법: `pnpm dedupe`를 실행한 다음 `pnpm why @omnitron-dev/titan`을 실행하여 단일 버전으로 해석되는지 확인합니다. 그렇지 않다면 패키지 전반의 피어 의존성(peer-dependency) 범위를 맞춥니다.

### 앱은 부팅되지만 첫 번째 요청이 멈춤 {#app-boots-but-first-request-hangs}

무거운 서비스가 아직 초기화되지 않았을 가능성이 큽니다. `afterCreate`에서 즉시 로딩(eager-load)하세요.

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

자세한 내용은 [모범 사례 / 무거운 서비스 즉시 로딩](./omnitron/best-practices.md#eager-loading-heavy-services)을 참조하세요.

### 개발 모드에서 워처가 계속 실행됨 {#watcher-fires-constantly-in-dev}

먼저 워처를 식별하세요. 부트스트랩 애플리케이션은 esbuild의 임포트 그래프를 사용하고, 명령 기반 애플리케이션은 파일시스템 워처를 사용합니다. 테스트 파일, 의존성 및 생성된 출력 디렉터리(`node_modules`, `dist`, `.turbo`, `coverage`, `.next` 포함)는 기본적으로 파일시스템 워처에서 무시됩니다.

추가 무시 항목은 glob 표현식이 아니라 **경로 세그먼트**입니다.

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**`는 일치하는 세그먼트가 아니므로 사용하지 마세요. 로그에서 변경된 경로를 확인하고, 부트스트랩 애플리케이션의 외부 패키지에서 생성된 출력을 감시하는 대신 중복된 워처를 제거하세요. [공유 워크스페이스 개발](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)을 참조하세요.

### 부트스트랩 정의를 읽는 동안 소스 워크스페이스 패키지가 실패함 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

소스를 내보내는 패키지가 TypeScript로만 존재하는 형제 `.js` 모듈을 임포트하는 경우, 일반 Node 로딩만으로는 충분하지 않습니다. 정의 리더는 애플리케이션 번들러와 동일한 정책으로 해당 워크스페이스 그래프를 컴파일해야 합니다. 데코레이터와 매개변수 프로퍼티 역시 컴파일이 필요하며, 단순히 임포트 확장자를 변경하는 것만으로는 이 계약을 해결할 수 없습니다.

`omnitron backend status`로 활성 소유자(owner)와 백엔드를 모두 확인하세요. 백엔드 핸드오프(handoff)는 소유자가 로드한 코드를 유지합니다. 워크로드를 시작하기 전에 정확한 소유자 런타임을 기준으로 개발 소스 경로를 검증하고, 소유자 교체가 필요한 경우 구체적인 일시 중지 및 롤백 계획을 마련해 두세요. 백엔드 소스 감시가 활성화되어 있다고 간주한 채로 소스 디렉터리에 JavaScript 파일을 복사하거나 고정 릴리스로 대체하지 마세요.

### "Daemon already running" (데몬이 이미 실행 중) {#daemon-already-running}

`omnitron backend status`와 `omnitron status`를 실행하여 서비스 중인 백엔드, 소유자 및 실행 중인 애플리케이션을 확인하세요. 재시작 후에는 프로세스 식별자만으로는 소유권을 판별할 수 없습니다. 중단된 런타임 업데이트의 경우 `omnitron runtime update status`로 저장된 계획을 확인하세요. 해당 영수증(receipt)에서 지원하는 복구 작업을 확인할 수 있습니다. [데몬 수명 주기](./omnitron/daemon.md) · [런타임 업데이트](./omnitron/cli.md#local-runtime-updates)

### 하트비트 / 디스커버리 플래핑 {#heartbeat--discovery-flapping}

손실을 보고한 계층을 확인하세요. `omnitron node check`는 등록된 노드 연결을 테스트합니다. Titan Discovery를 사용하는 애플리케이션은 레지스트리에서 자체 하트비트와 TTL을 유지합니다. 임계값을 변경하기 전에 실제 하트비트 간격, 레지스트리 지연 시간 및 구성된 TTL을 비교하세요. [Discovery TTL 튜닝](./titan/modules/discovery.mdx#ttl-tuning-guide)

### "broken anchor" 오류로 빌드가 실패함 {#build-fails-with-broken-anchor}

Lumen Markdown 링크는 제목에서 파생된 제목 앵커 ID를 사용합니다. `#someAnchor`로 링크했는데 제목이 `## Some long heading`이라면 실제 앵커는 `#some-long-heading`입니다.

해결 방법: 자동 생성된 슬러그와 일치시키세요. 빌드를 실행하면 경고를 통해 해석된 경로를 확인할 수 있습니다.

### React 컴포넌트가 너무 자주 리렌더링됨 {#react-component-re-renders-too-often}

먼저 브라우저의 Network 패널을 사용하여 React 렌더링과 네트워크 요청을 구분하세요. Netron React는 서비스, 메서드 및 직렬화된 인자로부터 캐시 키를 파생합니다. 동일한 값을 담은 새로 할당된 배열도 여전히 동일한 쿼리를 식별할 수 있습니다.

요청이 반복된다면 키, 컴포넌트 리마운트, `staleTime`, 무효화(invalidation) 및 리페치(refetch) 설정을 확인하세요. 키와 요청 횟수가 안정적이라면 React 프로파일러를 사용하여 변경된 상태나 상위 렌더링을 찾으세요. [쿼리 캐시 및 리페치 옵션](./frontend/netron/caching.md#cache-key)

### 서버 변경 후 TypeScript "Type X is not assignable to type Y" 오류 발생 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

호출자의 인자와 반환 타입을 새로운 서비스 선언과 비교하세요. 의도된 계약에 맞게 소비자와 해당 테스트를 업데이트하세요. 클라이언트와 서버가 별도로 배포되는 경우, 새 형태를 필수로 요구하기 전에 호환 가능한 전환 단계를 도입하세요. [서비스 계약](./titan/netron/services.md)

### 미들웨어에서 "Maximum call stack exceeded" 오류 발생 {#maximum-call-stack-exceeded-in-middleware}

재귀 미들웨어 문제입니다. 보통 미들웨어가 `next()`를 호출하여 동일한 미들웨어로 다시 진입할 때(가드 누락, 무한 재시도) 발생합니다.

해결 방법: 재시도 횟수를 제한하고, 호출당 `next()`가 정확히 한 번만 호출되도록 보장하세요.

### 배포 후 웹 앱에 ChunkLoadError가 표시됨 {#webapp-shows-chunkloaderror-after-deploy}

사용자 브라우저에 캐시된 이전 HTML이 이전 빌드에서 삭제된 JS 청크를 가져오려고 시도합니다.

해결 방법(두 가지를 함께 적용하세요):
1. **릴리스 전반에 걸쳐 이전 해시 청크를 온라인 상태로 유지:** `omnitron --json fleet publish-assets`(또는 `carryPreviousBuildForward` / `publishLocalAssets` — [불변 정적 에셋 풀](./omnitron/releases.md#immutable-static-asset-pools) 참조)를 통해 이전 빌드 에셋을 호스트의 불변 정적 에셋 풀로 이어서 유지하고, 누락된 에셋에 대해서는 SPA HTML 폴백 대신 `Cache-Control: no-store`가 포함된 실제 `404`를 반환하세요.
2. **브라우저에서 깔끔하게 복구:** Prism의 `useUpdateMonitor` / `isChunkLoadError`(또는 전역 `error`/`unhandledrejection` 리스너)를 사용하여 활성 번들이 대체되었을 때 세션당 한 번 페이지를 새로고침하세요.

### 호스트 인그레스가 `recoveryPending` 상태에 멈추거나 generation 충돌 발생 {#host-ingress-recovery-pending}

중단된 `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` 또는 `remove` 명령은 영구 게시 저널을 남기거나, 다른 운영자가 귀하의 적용이 실행되기 전에 호스트 인그레스 세대(generation)를 증가시켰을 수 있습니다.

- 먼저 상태를 확인하세요: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- 크래시나 리로드 실패 후 `recoveryPending`이 true인 경우, 배포를 다시 시도하기 전에 `omnitron --json infra ingress recover`로 저널을 명시적으로 조정(reconcile)하세요.
- generation 충돌 시에는 상태를 다시 읽고, 새로운 `expectedGeneration`으로 `infra ingress validate`를 다시 실행한 다음, 본인의 `(project, stack, app)` 소유자 매니페스트만 적용하세요. [호스트 소유 공개 인그레스](./omnitron/infrastructure.md#host-owned-public-ingress)를 참조하세요.

### 중단 이후 백엔드 업그레이드 또는 로컬 게이트웨이 리로드가 차단됨 {#backend-upgrade-recovery}

- 후보 백엔드가 인증서를 게시한 후 실패했거나 `unconfirmed` 보류 상태로 종료된 경우, `omnitron backend installation --recovery` 및 `omnitron backend recover <checkpoint> --certified-candidate --check`(또는 `omnitron backend recover --current-state --check`)로 복구 계획을 확인한 뒤 일치하는 검토 다이제스트(`--review <digest>`)만 적용하세요. [백엔드 핸드오프](./omnitron/backend-handoff.md)를 참조하세요.
- 변경되지 않은 체크아웃에서 로컬 Docker 재시작으로 인해 게이트웨이 업스트림 연결이 깨진 경우, `omnitron stack revalidate <project> <stack> --checkout-restart`로 복구를 미리 확인하고 일치하는 검토 다이제스트(`--review <sha256>`)를 적용하세요. 서로 다른 두 개의 전체 Git SHA 사이에서 `lua/*.lua` 변경 사항도 함께 적용할 때는 `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`로 미리 확인하고 `--review <sha256>`으로 적용하세요.

### 개발 모드 부팅 시 Redis "ECONNREFUSED" 오류 발생 {#redis-econnrefused-on-dev-boot}

인프라 컨테이너가 실행되지 않았습니다. 다음 중 하나를 수행하세요.

- `omnitron up` (인프라를 자동으로 프로비저닝함).
- `omnitron infra up` (인프라만 실행).
- `omnitron infra status` (별칭 `ps`)로 확인.

### 데이터베이스 마이그레이션이 잠김 {#database-migration-locked}

러너가 마이그레이션 잠금을 획득하지 못했습니다. 이미 진행 중인 배포를 확인하고 동일한 데이터베이스의 마이그레이션 상태를 점검하세요. PostgreSQL에서는 `pg_locks`로 권고 잠금(advisory lock) 보유자를 확인하고 `pg_stat_activity`로 해당 세션을 식별할 수 있습니다. 세션 수준 권고 잠금은 보유 중인 연결이 종료될 때 해제됩니다. `pg_advisory_unlock_all()`은 이를 호출한 세션에만 영향을 미칩니다.

활성 마이그레이션이 완료될 때까지 기다리거나 소유 배포의 복구 절차를 사용하세요. 보유자가 완료되면 다시 시도하기 전에 마이그레이션 이력과 체크섬을 검증하세요. [Omnitron 마이그레이션](./omnitron/migrations.md) · [PostgreSQL 권고 잠금](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" (헬스 프로브 시간 초과) {#health-probe-times-out}

헬스 엔드포인트 응답이 `health.timeout`(기본값 5초)보다 오래 걸립니다.

원인:
- 프로브가 실제 DB 쿼리를 수행함 — 캐시된 헬스 요약을 사용해야 합니다.
- 하나의 지표가 멈춤 — `omnitron health-check <app>`을 실행하여 프로브별 상세 보고서를 확인하고 느린 지표를 찾으세요.

해결 방법: 헬스 결과를 사전 캐시하고, 지표별 타임아웃을 설정하세요.

### 방금 로그인했는데 "JWT expired" 오류 발생 {#jwt-expired-but-i-just-signed-in}

발급 서비스와 검증기의 시간을 대조하고, 토큰의 만료 및 유효 시작(start-of-validity) 클레임을 구성된 시간 오차 허용치(skew tolerance)와 비교하세요. 토큰은 애플리케이션의 신뢰할 수 있는 도구 내에서만 유지하세요. 먼저 시간 오차(clock drift)를 교정한 다음 액세스 토큰 수명과 갱신 처리를 검토하세요. [토큰 발급 및 순환](./auth/token-issuance.md)

### CLI 명령이 아무것도 반환하지 않음 {#cli-command-returns-nothing}

원시 출력을 보려면 `--json`을 사용하세요. 대부분의 명령은 표시할 내용이 없으면 출력을 생략합니다.

```bash
omnitron --json status
```

### 풀 리퀘스트의 CI가 관련 없는 테스트에서 실패함 {#pull-request-fails-ci-on-unrelated-test}

테스트 간 공유 상태가 있는지 확인하세요. 흔한 원인은 다음과 같습니다.
- `vi.useFakeTimers()`가 복원되지 않음 — 다음 테스트로 누수됩니다.
- 싱글톤 모의(mock) 상태 — `beforeEach`에서 `vi.clearAllMocks()`를 호출하세요.
- 롤백되지 않은 테스트에서 남은 DB 행.
- `tmp/` 외부에 대한 파일시스템 쓰기.

실패한 테스트를 격리하여 실행하세요: `vitest run path/to/file.test.ts -t 'test name'`.

## 다음으로 확인할 문서 {#where-to-look-next}

위의 질문으로 해결되지 않았다면 다음 문서를 확인하세요.

| 증상 | 페이지 |
| --- | --- |
| 모듈별 이슈 | 해당 모듈 페이지 → "Anti-patterns" 섹션 |
| RPC / 와이어 이슈 | [Netron 전송 계층](./frontend/netron/transports.md) + [오류](./frontend/netron/errors.md) |
| 인증 이슈 | [인증 및 RBAC](./omnitron/auth-rbac.md) |
| 데몬이 시작되지 않음 | [데몬](./omnitron/daemon.md) |
| 테스트 이슈 | [테스팅](./testing/index.md) |
| 느림 / 높은 CPU 사용량 | [관측 가능성](./omnitron/observability.md) |
| 인프라 (Postgres/Redis) | [인프라](./omnitron/infrastructure.md) |
| 컴포넌트가 잘못 렌더링됨 | [Prism 컴포넌트](./frontend/prism/components.md) |
| 수정 사항을 기여하고 싶음 | [기여하기](./community/contributing.md) |

## 함께 보기 {#see-also}

- [비교](./comparison.md) — "왜 이 스택인가"에 대한 배경
- [모범 사례](./omnitron/best-practices.md) — 위 문제들의 대부분을 예방하는 패턴
- [아키텍처](./foundations/architecture.md) — 계층이 구성되는 방식
