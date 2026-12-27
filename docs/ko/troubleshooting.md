---
sidebar_position: 4
id: "ko/troubleshooting"
slug: "/ko/docs/troubleshooting"
title: "FAQ 및 문제 해결"
description: "스택 전반에서 자주 나오는 질문과 흔히 겪는 문제들을 정리합니다."
locale: "ko"
canonicalId: "troubleshooting"
canonicalSha256: "1d66cc2830507be4"
---

# FAQ 및 문제 해결 {#faq-troubleshooting}

`E401`, 누락된 패키지 버전, lockfile 무결성 또는 최소 릴리스 경과 시간(minimum release age) 오류가 발생한 경우 [레지스트리 진단](./getting-started/package-registry.md#troubleshooting)부터 확인하시기 바랍니다.

가장 자주 등장하는 질문과 오류를 정리한 문서입니다. 각 모듈별 페이지에는 개별 "안티패턴" 섹션이 있으며, 이 페이지에서는 스택 전반에 걸친 공통 사항을 다룹니다.

## 자주 묻는 질문(FAQ) {#faq}

### 왜 데코레이터를 사용하나요? {#why-decorators}

Titan은 TypeScript 데코레이터에서 서비스, 모듈 및 주입 선언을 읽어 들입니다. 배포된 설정을 따르려면 `experimentalDecorators`와 `emitDecoratorMetadata`를 활성화하고, 부트스트래핑 전에 `reflect-metadata`를 임포트해야 합니다. 런타임에서는 명시적 토큰으로 인터페이스를 식별합니다. [빠른 시작](./getting-started/quickstart.md) · [의존성 주입](./titan/di/overview.md)

### 왜 커스텀 DI 컨테이너(Nexus)를 사용하나요? {#why-a-custom-di-container-nexus}

Nexus는 Titan 내부에서 프로바이더(provider)를 관리합니다. 토큰은 리졸브(resolve)할 대상을 식별하고, 프로바이더는 이를 생성하는 방법을 정의하며, 스코프(scope)는 인스턴스의 수명을 제어합니다. 예를 들어 데이터베이스 풀은 애플리케이션의 전체 수명 동안 유지될 수 있는 반면, 요청 컨텍스트는 단일 호출 동안만 유지됩니다. [프로바이더 선언](./titan/di/providers.md) · [스코프](./titan/di/scopes.md)

### 왜 네트워크 전송(wire)에 JSON 대신 MessagePack을 사용하나요? {#why-messagepack-over-json-for-the-wire}

Netron의 바이너리 프로토콜은 MessagePack을 사용합니다. 단순한 숫자, 문자열, 객체, 배열 이상의 값을 표현해야 할 때는 양쪽 모두 확장 타입(extension type)에 대해 합의가 이루어져야 합니다. Titan은 `Date`, `Map`, `BigInt` 등의 값에 대한 코덱을 등록합니다. 인코딩된 크기는 실제 메시지에 따라 달라집니다. [와이어 타입 및 확장 코드](./titan/netron/serialization.md)

### 왜 앱별 사이드카(sidecar)가 아니라 단일 데몬을 사용하나요? {#why-one-daemon-not-per-app-sidecars}

각 노드는 등록된 애플리케이션을 위해 하나의 컨트롤 플레인(control plane)을 제공합니다. CLI와 Console은 Netron을 사용하여 상태를 조회하고 생명주기 작업을 요청합니다. 상주 실행(resident execution) 방식을 사용하면 소유자(owner)가 애플리케이션 프로세스를 유지하고 가디언(guardian)이 백엔드를 감시합니다. 이를 통해 백엔드를 교체하는 동안에도 실행 중인 애플리케이션을 그대로 유지할 수 있습니다. [노드 아키텍처 도해](./omnitron/architecture.md) · [백엔드 교체](./omnitron/backend-handoff.md)

### 왜 모노레포(monorepo)를 사용하나요? {#why-monorepo}

워크스페이스를 통해 메인테이너는 서비스 계약(contract), 클라이언트, 그리고 테스트를 함께 변경할 수 있습니다. 별도의 저장소에 있는 애플리케이션은 공유 타입을 패키지로 배포할 수 있습니다. 어느 구조를 선택하든 클라이언트와 서버가 독립적으로 배포되는 경우에는 호환성 계획이 필요합니다. [워크스페이스 구조](./foundations/monorepo.md)

### Titan은 프로덕션 환경에서 사용할 수 있나요? {#is-titan-production-ready}

애플리케이션이 의존하는 경로를 직접 평가해야 합니다. 실제 환경에 준하는 부하 조건에서 시작, 정상 종료(graceful shutdown), 의존성 실패, 마이그레이션 및 복구 동작을 검증하시기 바랍니다. 프로덕션 준비 가이드에서 점검 항목을 확인할 수 있으며, 호환성 페이지에서는 지원되는 런타임을 확인할 수 있습니다. [프로덕션 준비 상태](./deployment/production-readiness.md) · [호환성](./reference/compatibility.md)

### 왜 X 모듈이 없나요? {#why-isnt-there-x-module}

[모듈 맵](./titan/modules/module-map.mdx)에는 배포된 연동 모듈과 각 모듈의 역할이 정리되어 있습니다. 애플리케이션에 특화된 기능이 필요하다면 해당 기능의 프로바이더, 의존성, 생명주기를 Titan 모듈로 선언하시기 바랍니다. [모듈 작성하기](./titan/modules-system/authoring-modules.md)

### Bun이나 Deno를 사용할 수 있나요? {#can-i-use-bun-or-deno}

Omnitron 데몬은 Node.js에서 실행됩니다. 일부 라이브러리 패키지는 Bun과 Deno에서도 선별된 API에 대한 테스트를 수행합니다. 애플리케이션에서 임포트하는 패키지와 런타임 조합을 확인하시기 바랍니다. [크로스 런타임 지원 범위](./testing/cross-runtime.md) · [호환성](./reference/compatibility.md)

### 가격 정책 및 라이선스는 어떻게 되나요? {#how-does-pricing--licensing-work}

공개된 Omnitron 저장소는 MIT 라이선스를 따릅니다. 이 라이선스는 코드의 사용 및 배포 조건을 규정합니다. 호스팅, 도메인 및 사용자가 활성화하는 외부 서비스 비용은 별도입니다. [라이선스](https://github.com/omnitron-dev/omni/blob/v0.4.41/LICENSE)

### 이 스택을 사용하지 말아야 하는 경우는 언제인가요? {#when-should-i-not-use-this-stack}

프로젝트에 필요한 패키지만 선택하여 사용하시기 바랍니다. Lumen은 일반적인 웹 호스트에 정적 사이트를 배포할 수 있습니다. Xec은 단일 자동화 작업을 독립적으로 실행할 수 있습니다. 브라우저에서는 React 없이 `netron-browser`를 통해 Netron을 호출할 수 있습니다. 슈퍼바이저(supervisor)는 프로세스와 인프라를 위한 영속적인 컨트롤 플레인이 필요할 때 적합합니다. [Lumen 사용 사례](./lumen/use-cases.md) · [프로젝트 스타터](./omnitron/projects.md#choose-a-project) · [호환성](./reference/compatibility.md)

## 문제 해결 {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

컨테이너가 토큰 `X`에 대한 프로바이더를 찾지 못했습니다. 원인은 다음과 같습니다:

| 원인 | 해결 방법 |
| ----- | --- |
| 모듈을 가져오지(import) 않음 | 상위 모듈의 `imports: [...]`에 추가합니다 |
| 프로바이더 누락 | `providers: [...]`에 `{provide: TOKEN, useClass: ...}`를 추가합니다 |
| 순환 의존성 | 의존성 경로를 점검하고 공유 프로바이더를 분리하거나 명시적 경계를 도입합니다 |
| 두 개의 `@omnitron-dev/titan` 버전이 설치됨 | `pnpm why @omnitron-dev/titan`을 실행하여 단일 해석 버전만 보고되는지 확인합니다 |
| 잘못된 모듈 참조(예: 서비스가 `Bar`에 있는데 `Foo` 앱을 임포트한 경우) | `app.resolve(TOKEN)`으로 내부를 점검한 뒤 선언 위치를 추적합니다 |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Omnitron의 모듈-워커(module-worker) 모드로 앱을 실행할 때 이 오류가 표시됩니다:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

원인: 앱이 데몬과 다른 `@omnitron-dev/titan` 버전을 고정했거나, **또는** 워크스페이스에 병렬 `node_modules`가 있어 서로 다르게 해석되고 있습니다.

해결 방법: `pnpm dedupe`를 실행한 뒤 `pnpm why @omnitron-dev/titan`을 실행하여 단일 해석 버전만 반환되는지 확인합니다. 그렇지 않다면 패키지 전반의 피어 의존성(peer-dependency) 범위를 맞춥니다.

### 앱은 부팅되지만 첫 요청에서 멈추는 경우 {#app-boots-but-first-request-hangs}

무거운 서비스가 아직 초기화되지 않았을 가능성이 높습니다. `afterCreate`에서 즉시 로딩(eager-load)하세요:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

[모범 사례 / 무거운 서비스 즉시 로딩](./omnitron/best-practices.md#eager-loading-heavy-services)을 참고하세요.

### 개발 환경에서 워처가 계속 트리거되는 경우 {#watcher-fires-constantly-in-dev}

먼저 워처의 종류를 파악하세요. 부트스트랩 애플리케이션은 esbuild의 임포트 그래프를 사용하고, 명령 기반(command-based) 애플리케이션은 파일시스템 워처를 사용합니다. 테스트 파일, 의존성 및 생성된 출력 디렉터리(`node_modules`, `dist`, `.turbo`, `coverage`, `.next` 포함)는 기본적으로 파일시스템 워처에서 무시됩니다.

추가 무시 대상은 glob 표현식이 아니라 **경로 세그먼트(path segments)**입니다:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**`를 사용하지 마세요. 일치하는 세그먼트가 아닙니다. 부트스트랩 애플리케이션의 외부 패키지에서 생성된 출력을 감시하기보다는, 로그에서 변경된 경로를 확인하고 불필요한 중복 워처를 제거하세요. [공유 워크스페이스 개발](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)을 참고하세요.

### 부트스트랩 정의를 읽는 동안 소스 워크스페이스 패키지가 실패하는 경우 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

소스 내보내기(source-exporting) 패키지가 TypeScript로만 존재하는 형제 `.js` 모듈을 임포트하는 경우 일반 Node 로딩으로는 충분하지 않습니다. 정의 리더(definition reader)는 애플리케이션 번들러와 동일한 정책으로 해당 워크스페이스 그래프를 컴파일해야 합니다. 데코레이터와 파라미터 프로퍼티도 컴파일이 필요하며, 임포트 확장자만 변경해서는 이 규약을 해결할 수 없습니다.

`omnitron backend status`로 활성 소유자(owner)와 백엔드를 모두 확인하세요. 백엔드 핸드오프는 소유자가 로드한 코드를 유지합니다. 워크로드를 시작하기 전에 정확한 소유자 런타임에 대해 개발 소스 경로를 검증하고, 필요한 소유자 교체는 구체적인 일시 중지 및 롤백 계획 아래에서 진행하세요. 백엔드 소스 감시가 활성화되어 있다고 주장하면서 JavaScript 파일을 소스 디렉터리에 복사하거나 고정 릴리스로 대체하지 마세요.

### "Daemon already running" {#daemon-already-running}

`omnitron backend status`와 `omnitron status`를 실행하여 요청을 처리 중인 백엔드, 해당 소유자 및 실행 중인 애플리케이션을 확인하세요. 재시작 후에는 프로세스 식별자만으로 소유권을 확정할 수 없습니다. 중단된 런타임 업데이트의 경우 `omnitron runtime update status`로 저장된 계획을 점검하세요. 영수증(receipt)을 통해 지원되는 복구 작업을 확인할 수 있습니다. [데몬 수명 주기](./omnitron/daemon.md) · [런타임 업데이트](./omnitron/cli.md#local-runtime-updates)

### 하트비트 / 디스커버리가 불안정하게 반복(flapping)되는 경우 {#heartbeat--discovery-flapping}

손실을 보고한 레이어를 식별하세요. `omnitron node check`는 등록된 노드 연결을 테스트합니다. Titan Discovery를 사용하는 애플리케이션은 레지스트리 내에서 자체 하트비트와 TTL을 유지 관리합니다. 임계값을 변경하기 전에 실제 하트비트 간격, 레지스트리 지연 시간 및 구성된 TTL을 비교하세요. [Discovery TTL 튜닝](./titan/modules/discovery.mdx#ttl-tuning-guide)

### "broken anchor" 오류로 빌드가 실패하는 경우 {#build-fails-with-broken-anchor}

Lumen Markdown 링크는 제목에서 파생된 제목 앵커 ID를 사용합니다. 제목이 `## Some long heading`인데 `#someAnchor`로 링크하면 실제 앵커는 `#some-long-heading`이 됩니다.

해결 방법: 자동 생성된 슬러그와 일치시키세요. 빌드를 실행하면 경고 메시지에 해석된 경로가 표시됩니다.

### React 컴포넌트가 너무 자주 리렌더링되는 경우 {#react-component-re-renders-too-often}

먼저 브라우저의 Network 패널을 사용해 React 렌더링과 네트워크 요청을 구분하세요. Netron React는 서비스, 메서드 및 직렬화된 인자에서 캐시 키를 파생합니다. 동일한 값을 담고 새로 할당된 배열이라도 여전히 같은 쿼리를 식별할 수 있습니다.

요청이 반복된다면 키, 컴포넌트 리마운트, `staleTime`, 무효화(invalidation) 및 리페치(refetch) 설정을 확인하세요. 키와 요청 횟수가 안정적이라면 React 프로파일러를 사용하여 변경된 상태나 상위 렌더링을 찾으세요. [쿼리 캐시 및 리페치 옵션](./frontend/netron/caching.md#cache-key)

### 서버 변경 후 TypeScript "Type X is not assignable to type Y" 오류가 발생하는 경우 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

호출자의 인자 및 반환 타입을 새 서비스 선언과 비교하세요. 의도된 규약에 맞게 컨슈머와 해당 테스트를 업데이트하세요. 클라이언트와 서버가 별도로 배포되는 경우 새 형태를 필수로 요구하기 전에 호환되는 전환 단계를 도입하세요. [서비스 규약](./titan/netron/services.md)

### 미들웨어에서 "Maximum call stack exceeded" 오류가 발생하는 경우 {#maximum-call-stack-exceeded-in-middleware}

재귀 미들웨어 문제입니다 — 보통 `next()`를 호출하는 미들웨어가 동일한 미들웨어로 다시 진입할 때 발생합니다(가드 누락, 무한 재시도 등).

해결 방법: 재시도 횟수를 제한하고 호출당 `next()`가 정확히 한 번만 호출되도록 하세요.

### 배포 후 웹 앱에 ChunkLoadError가 표시되는 경우 {#webapp-shows-chunkloaderror-after-deploy}

사용자 브라우저에 캐시된 이전 HTML이 삭제된 JS 청크를 가져오려고 시도합니다.

해결 방법: 앱 셸(예: 전역 `error`/`unhandledrejection` 리스너 또는 React 에러 바운더리)에서 `ChunkLoadError`를 포착하고 세션당 한 번 페이지를 새로고침하여 브라우저가 새 HTML과 청크 매니페스트를 가져오도록 하세요.

### 개발 부팅 시 Redis "ECONNREFUSED" 오류가 발생하는 경우 {#redis-econnrefused-on-dev-boot}

인프라 컨테이너가 실행되지 않았습니다. 다음 중 하나를 수행하세요:

- `omnitron up` (인프라를 자동으로 프로비저닝합니다).
- `omnitron infra up` (인프라만 실행합니다).
- `omnitron infra status`(별칭 `ps`)를 확인합니다.

### 데이터베이스 마이그레이션이 잠긴(locked) 경우 {#database-migration-locked}

러너가 마이그레이션 잠금을 획득하지 못했습니다. 이미 진행 중인 배포를 확인하고 동일한 데이터베이스의 마이그레이션 상태를 점검하세요. PostgreSQL에서는 `pg_locks`로 어드바이저리 락(advisory lock) 보유자를 확인하고 `pg_stat_activity`로 해당 세션을 식별할 수 있습니다. 세션 수준 어드바이저리 락은 보유 중인 연결이 종료되면 해제됩니다. `pg_advisory_unlock_all()`은 이를 호출한 세션에만 영향을 미칩니다.

활성 마이그레이션이 완료될 때까지 기다리거나 소유 중인 배포의 복구 절차를 사용하세요. 보유자가 작업을 마치면 다시 시도하기 전에 마이그레이션 기록과 체크섬을 검증하세요. [Omnitron 마이그레이션](./omnitron/migrations.md) · [PostgreSQL 어드바이저리 락](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

헬스 엔드포인트 응답 시간이 `health.timeout`(기본값 5초)을 초과했습니다.

원인:
- 프로브가 실제 DB 쿼리를 실행함 — 캐시된 헬스 요약을 사용해야 합니다.
- 하나의 인디케이터가 응답 없음 상태임 — `omnitron health-check <app>`을 실행하여 프로브별 상세 보고서를 확인하고 느린 인디케이터를 찾으세요.

해결 방법: 헬스 결과를 사전 캐시하고 인디케이터별 타임아웃을 설정하세요.

### 방금 로그인했는데 "JWT expired" 오류가 발생하는 경우 {#jwt-expired-but-i-just-signed-in}

발급 서비스 기준으로 검증기(verifier)의 시각을 확인하고, 토큰의 만료(expiry) 및 유효 시작(start-of-validity) 클레임을 구성된 스큐 허용 오차(skew tolerance)와 비교하세요. 토큰은 애플리케이션의 신뢰할 수 있는 도구 내에서 보관하세요. 먼저 시계 드리프트(clock drift)를 교정한 다음 액세스 토큰 수명과 리프레시 처리를 검토하세요. [토큰 발급 및 순환](./auth/token-issuance.md)

### CLI 명령어가 아무것도 반환하지 않는 경우 {#cli-command-returns-nothing}

원시 출력을 보려면 `--json`을 사용하세요. 대부분의 명령어는 표시할 내용이 없으면 출력을 생략합니다.

```bash
omnitron --json status
```

### 풀 리퀘스트의 CI가 관련 없는 테스트에서 실패하는 경우 {#pull-request-fails-ci-on-unrelated-test}

테스트 간에 공유되는 상태가 있는지 확인하세요. 흔한 원인은 다음과 같습니다:
- `vi.useFakeTimers()`가 복원되지 않아 다음 테스트로 누수됨.
- 싱글톤 모크 상태 — `beforeEach`에서 `vi.clearAllMocks()`를 호출하세요.
- 롤백되지 않은 테스트에서 남은 DB 행(row).
- `tmp/` 외부에 기록된 파일시스템 쓰기.

실패한 테스트를 격리하여 실행해 보세요: `vitest run path/to/file.test.ts -t 'test name'`.

## 다음으로 확인할 곳 {#where-to-look-next}

위 질문이 도움이 되지 않았다면 다음을 확인하세요:

| 증상 | 페이지 |
| ------- | ---- |
| 모듈별 문제 | 해당 모듈 페이지 → "Anti-patterns" 섹션 |
| RPC / 와이어 문제 | [Netron 트랜스포트](./frontend/netron/transports.md) + [오류](./frontend/netron/errors.md) |
| 인증 문제 | [인증 및 RBAC](./omnitron/auth-rbac.md) |
| 데몬이 시작되지 않음 | [데몬](./omnitron/daemon.md) |
| 테스트 문제 | [테스팅](./testing/index.md) |
| 속도 저하 / 높은 CPU 사용량 | [관측성](./omnitron/observability.md) |
| 인프라(Postgres/Redis) | [인프라](./omnitron/infrastructure.md) |
| 컴포넌트가 잘못 렌더링됨 | [Prism 컴포넌트](./frontend/prism/components.md) |
| 수정 사항을 기여하고 싶음 | [기여하기](./community/contributing.md) |

## 함께 보기 {#see-also}

- [비교](./comparison.md) — "왜 이 스택인가"에 대한 배경
- [모범 사례](./omnitron/best-practices.md) — 위 문제의 대부분을 예방하는 패턴
- [아키텍처](./foundations/architecture.md) — 레이어들이 어떻게 구성되는지
