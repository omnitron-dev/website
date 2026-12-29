---
sidebar_position: 4
id: "ko/testing/cross-runtime"
slug: "/ko/docs/testing/cross-runtime"
title: "크로스 런타임 테스트"
description: "하나의 테스트 소스를 수정 없이 Node, Bun, Deno에서 실행합니다."
locale: "ko"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# 크로스 런타임 테스트 {#cross-runtime-testing}

플랫폼의 유틸리티 패키지(`common`, `cuid`, `eventemitter`, `msgpack`)와 Titan 자체는 세 가지 런타임을 대상으로 합니다:

| 런타임 | 테스트 러너 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (vitest 호환) |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing`의 런타임 어댑터를 통해 작성하면 동일한 테스트 소스가 세 런타임 모두에서 실행됩니다.

## 필요한 이유 {#why-bother}

| 이유 | 적용 대상 |
| --- | ---- |
| TS 기능(데코레이터, 최상위 await, ESM 해석)의 **런타임 간 차이 포착** | 라이브러리 작성자 |
| Node 전용 가정 없이 **Bun 전용 성능 경로 검증** | 성능이 중요한 코드 |
| 암묵적인 파일/네트워크 접근을 드러내기 위해 **Deno의 권한 모델에서 실행** | 보안이 중요한 코드 |

애플리케이션 코드(Node에서만 실행되는 Titan 앱)의 경우 단일 런타임으로 충분합니다. 세 런타임 모두에서 소비되는 **라이브러리**의 경우 크로스 런타임 테스트 계층이 안전망 역할을 합니다.

## 어댑터 {#the-adapter}

```typescript
import { loadRuntimeAdapter, RUNTIME } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();   // resolves to the right runtime's test() + expect()

t.test('basics', () => {
  t.expect(1 + 1).toBe(2);
});

t.test('async', async () => {
  const result = await Promise.resolve(42);
  t.expect(result).toBe(42);
});

t.test('isolation', () => {
  // Each test gets fresh state — same semantics across runtimes
});

t.describe('grouped', () => {
  t.beforeEach(() => { /* ... */ });
  t.test('child', () => { /* ... */ });
});
```

`RUNTIME`은 `'node' | 'bun' | 'deno'` 중 하나이며, 드물게 런타임별 단언(assertion)이 필요할 때 유용합니다:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test('uses correct platform API', () => {
  if (RUNTIME === 'bun') {
    t.expect(Bun.version).toBeDefined();
  } else if (RUNTIME === 'node') {
    t.expect(process.versions.node).toBeDefined();
  }
});
```

## 스위트 실행하기 {#running-the-suite}

동일한 파일, 세 가지 명령어:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

CI에서는 세 가지 모두 실행합니다:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

세 런타임 모두에서 통과하는 테스트는 이식성이 확보된 테스트입니다.

## 흔한 함정 {#common-pitfalls}

### ESM 해석 {#esm-resolution}

Node + Bun + Deno 모두 ESM을 지원하지만 미묘한 차이가 있습니다:

| 기능 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 접두사 | 필수 | 선택 | 필수 |
| `npm:` 접두사 | 해당 없음 | 해당 없음 | npm 사용 시 필수 |
| TypeScript 직접 실행 | 플래그 필요 | 지원 | 지원 |
| 최상위 await | 지원 | 지원 | 지원 |

내장 모듈을 임포트할 때는 `node:` 접두사를 일관되게 사용합니다:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

접두사 없는 `'path'`는 피해야 합니다. Node + Bun에서는 동작하지만 Deno에서는 실패합니다.

### 파일 시스템 접근 {#file-system-access}

Deno는 명시적인 `--allow-read` / `--allow-write` 플래그를 요구합니다. 파일 시스템(FS)을 다루는 테스트에는 다음이 필요합니다:

```bash
deno test --allow-read --allow-write test/...
```

또는 범위를 제한합니다:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun에는 이에 상응하는 설정이 없으며 항상 허용됩니다.

### 프로세스 / 환경 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno에서 `process.env`를 읽으려면 `--allow-env`가 필요합니다.

### 성능 API {#performance-apis}

`performance.now()`는 세 런타임 모두에서 동작하며, `process.hrtime`은 Node 전용입니다. 크로스 런타임 시간 측정에는 `performance`를 사용합니다:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### 암호화 {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto가 범용적인 경로입니다.

## 조건부 건너뛰기 {#conditional-skips}

Deno 런타임 어댑터는 `.skip`이나 `.skipIf` 메서드가 없는 일반 함수로 `t.test`를 내보냅니다. Node, Bun, Deno 전반에서 스위트의 이식성을 유지하려면 테스트를 등록하기 전이나 테스트 본문 내부에서 `RUNTIME`으로 런타임별 테스트를 가드합니다:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

// Portable across Node, Bun, and Deno:
if (RUNTIME !== 'deno') {
  t.test('uses Node/Bun-specific API', () => {
    // ... Node/Bun test
  });
}

if (RUNTIME === 'bun') {
  t.test('Bun-only feature', () => {
    // ... Bun-specific test
  });
}
```

특정 런타임을 제외한 **이유**를 주석으로 문서화합니다. 설명 없는 건너뛰기는 시간이 지나면 방치되어 부실해집니다.

## 스위트 수준 설정 {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals:     true,             // required by `loadRuntimeAdapter()` on Node
    include:     ['**/*.test.ts'],
    pool:        'forks',
  },
});
```

### Bun {#bun}

```toml
# bunfig.toml
[test]
preload = ["./test/setup.ts"]
timeout = 10000
```

### Deno {#deno}

```jsonc
// deno.json
{
  "test": {
    "include": ["**/*.test.ts"]
  }
}
```

## 런타임 간 벤치마크 {#benchmarks-across-runtimes}

```typescript
import { PerfTimer } from '@omnitron-dev/testing/performance';
import { RUNTIME } from '@omnitron-dev/testing';

const timer = new PerfTimer();

for (let i = 0; i < 10_000; i++) {
  timer.mark('v1:start');
  parseV1(input);
  timer.mark('v1:end');
  timer.measure('v1', 'v1:start', 'v1:end');

  timer.mark('v2:start');
  parseV2(input);
  timer.mark('v2:end');
  timer.measure('v2', 'v2:start', 'v2:end');
}

console.log(RUNTIME, {
  v1: timer.getPercentile('v1', 50),
  v2: timer.getPercentile('v2', 50),
});
```

단일 실행이나 평균값보다는 백분위수(percentile)를 비교합니다. 한 번의 스케줄링 지연은 평균값을 움직이지만 중앙값(median)은 움직이지 않으며, 부하가 걸린 머신에서는 이것이 코드를 측정하는 것과 호스트를 측정하는 것의 차이를 만듭니다. 세 런타임을 모두 실행하여 비교해 봅니다. 일반적으로 순수 JS 작업은 Bun이, 생태계 성숙도는 Node가, 시작 시간은 Deno가 우수합니다.

## 플랫폼 자체에서의 활용 {#where-the-platform-itself-uses-this}

유틸리티 패키지(`common`, `cuid`, `eventemitter`, `msgpack`)는 CI 매트릭스 전반에서 `test/*.spec.ts`(및 `common`과 `eventemitter`의 `test/runtime/{bun,deno}-all.test.ts`)를 통해 크로스 런타임 테스트 스위트를 실행합니다.

Titan + Omnitron은 Node만을 대상으로 합니다(런타임 자체는 Bun + Deno에서도 동작하지만, 데몬은 Node의 child_process 모델을 전제로 합니다).

## 모범 사례 {#best-practices}

- 라이브러리 패키지는 **크로스 런타임을 기본값으로** 설정합니다.
- 애플리케이션 코드는 앱이 명시적으로 Bun/Deno를 대상으로 하지 않는 한 **Node 전용으로** 작성합니다.
- 어디서나 내장 모듈에 **`node:` 접두사를 사용합니다**.
- 두 가지 모두 존재하는 경우 Node 전용 API보다 **웹 표준**(Web Crypto, `fetch`, `performance`, `URL`)을 우선합니다.
- **`// skipIf bun: reason`** 형식으로 건너뛰기 사유를 문서화합니다.

## 안티패턴 {#anti-patterns}

- 이식성이 있어야 하는 테스트에서 **`process.platform === 'darwin'`** 을 확인하는 것. 플랫폼별 로직은 테스트 대상 모듈로 내려보내고, 테스트에서는 동작을 일반적으로 단언합니다.
- 건너뛰기 가드 없이 **크로스 런타임 테스트에서 Bun 전용 API 사용** — Node에서 숨겨진 실패를 유발합니다.
- **`__dirname` / `__filename`.** 대신 `fileURLToPath(import.meta.url)`로 대체합니다.

## 참고 항목 {#see-also}

- [테스트 개요](./index.md)
- [Testing 패키지](./testing-package.md) — 어댑터 API
- [Bun 문서](https://bun.sh/docs/cli/test)
- [Deno 테스트 문서](https://docs.deno.com/runtime/manual/basics/testing/)
