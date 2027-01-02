---
sidebar_position: 4
id: "ko/testing/cross-runtime"
slug: "/ko/docs/testing/cross-runtime"
title: "크로스 런타임 테스트"
description: "수정 없이 Node, Bun, Deno에서 동일하게 실행되는 단일 테스트 소스."
locale: "ko"
canonicalId: "testing/cross-runtime"
canonicalSha256: "3766303dcf63630a"
---

# 크로스 런타임 테스트 {#cross-runtime-testing}

핵심 유틸리티 패키지(`common`, `eventemitter`, `msgpack`)와 Titan 자체는 여러 런타임을 대상으로 합니다(`common`, `eventemitter`, `titan`은 Node 22+, Bun 1.2+, Deno 2.x 지원, `msgpack`는 Vitest + Bun 지원):

| 런타임 | 테스트 러너 |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (vitest 호환) |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing`의 런타임 어댑터를 통해 작성하면 세 런타임 모두에서 동일한 테스트 소스를 실행할 수 있습니다.

## 크로스 런타임 테스트가 필요한 이유 {#why-bother}

| 이유 | 적용 대상 |
| --- | ---- |
| **런타임 간 차이 포착** (데코레이터, top-level await, ESM 해석 등 TS 기능) | 라이브러리 작성자 |
| **Node 전용 가정 없이 Bun 특화 성능 경로 검증** | 성능이 중요한 코드 |
| **Deno의 권한 모델에서 실행하여** 암묵적인 파일/네트워크 접근 노출 | 보안이 중요한 코드 |

애플리케이션 코드(예: Node에서만 실행되는 Titan 앱)는 단일 런타임으로 충분합니다. 반면 세 런타임 모두에서 소비되는 **라이브러리**의 경우, 크로스 런타임 테스트 계층이 안전망 역할을 합니다.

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

## 테스트 스위트 실행하기 {#running-the-suite}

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

세 런타임 모두에서 통과하는 테스트는 이식성이 보장됩니다.

## 자주 발생하는 함정 {#common-pitfalls}

### ESM 해석 {#esm-resolution}

Node, Bun, Deno 모두 ESM을 지원하지만 미묘한 차이가 있습니다:

| 기능 | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` 접두사 | 필수 | 선택 | 필수 |
| `npm:` 접두사 | 해당 없음 | 해당 없음 | npm에 필수 |
| TypeScript 직접 실행 | 플래그 필요 | 지원 | 지원 |
| Top-level await | 지원 | 지원 | 지원 |

내장 모듈을 임포트할 때는 `node:` 접두사를 사용하세요:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

접두사 없는 `'path'`는 피하세요. Node와 Bun에서는 동작하지만 Deno에서는 실패합니다.

### 파일 시스템 접근 {#file-system-access}

Deno는 명시적인 `--allow-read` / `--allow-write` 플래그를 요구합니다. 파일 시스템에 접근하는 테스트에는 다음이 필요합니다:

```bash
deno test --allow-read --allow-write test/...
```

또는 범위를 지정합니다:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node와 Bun에는 이에 해당하는 옵션이 없으며 항상 허용됩니다.

### 프로세스 / 환경 변수 {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno에서는 `process.env` 읽기를 위해 `--allow-env`가 필요합니다.

### Performance API {#performance-apis}

`performance.now()`는 세 런타임 모두에서 동작하며, `process.hrtime`은 Node 전용입니다. 크로스 런타임 시간 측정에는 `performance`를 사용하세요:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Crypto {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto가 범용적인 표준 경로입니다.

## 조건부 건너뛰기 {#conditional-skips}

Deno 런타임 어댑터는 `.skip`이나 `.skipIf` 메서드가 없는 일반 함수로 `t.test`를 내보냅니다. Node, Bun, Deno 간에 테스트 스위트의 이식성을 유지하려면 테스트를 등록하기 전이나 테스트 본문 내부에서 `RUNTIME`으로 런타임별 테스트를 가드하세요:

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

특정 런타임을 제외하는 **이유**를 주석으로 문서화하세요. 설명 없는 건너뛰기는 시간이 지나면 방치되어 문제를 일으킵니다.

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

단일 실행 결과나 평균(mean) 대신 백분위수(percentile)를 비교하세요. 한 번의 스케줄링 지연만으로도 평균은 변하지만 중앙값(median)은 변하지 않으며, 부하가 걸린 머신에서는 이것이 코드 자체를 측정하는 것과 호스트 상태를 측정하는 것의 차이를 만듭니다. 세 런타임을 모두 실행해 비교해 보세요. 일반적으로 순수 JS 연산은 Bun이, 생태계 성숙도는 Node가, 시작 시간은 Deno가 가장 뛰어납니다.

## 플랫폼 자체에서의 활용 {#where-the-platform-itself-uses-this}

`v0.4.51` 기준으로 크로스 런타임 테스트 러너는 `common`(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`(`test/runtime/bun-all.test.ts` 및 `test/runtime/deno.test.ts`), `titan`(`test/runtime/{bun,deno}-all.test.ts`), 그리고 `msgpack`(Vitest + `bun test`, Deno 스위트 없음)에 위치해 있습니다.

Titan은 `engines`에 Node 22+ 및 Bun 1.2+를 선언하고 있으며(Bun 및 Deno 런타임 스위트 포함), Omnitron 데몬은 Node 전용입니다(Node의 `child_process`와 슈퍼비전 모델을 전제로 함).

## 모범 사례 {#best-practices}

- 라이브러리 패키지에서는 **크로스 런타임을 기본값**으로 삼으세요.
- 앱이 명시적으로 Bun/Deno를 대상으로 하지 않는 한 애플리케이션 코드는 **Node 전용**으로 유지하세요.
- 모든 곳에서 내장 모듈에 **`node:` 접두사**를 사용하세요.
- 두 가지가 모두 존재하는 경우 Node 전용 API보다 **웹 표준**(Web Crypto, `fetch`, `performance`, `URL`)을 우선 사용하세요.
- **건너뛰기(skip)를 문서화**할 때는 `// skipIf bun: reason` 형식을 사용하세요.

## 안티패턴 {#anti-patterns}

- 이식성이 있어야 하는 테스트에서의 **`process.platform === 'darwin'` 검사.** 플랫폼별 로직은 테스트 대상 모듈로 내려보내고, 테스트에서는 동작을 범용적으로 단언하세요.
- 건너뛰기 가드 없이 **크로스 런타임 테스트에서 Bun 전용 API 사용** — Node에서 숨겨진 실패를 유발합니다.
- **`__dirname` / `__filename`.** 대신 `fileURLToPath(import.meta.url)`를 사용하세요.

## 함께 보기 {#see-also}

- [테스트 개요](./index.md)
- [Testing 패키지](./testing-package.md) — 어댑터 API
- [Bun 문서](https://bun.sh/docs/cli/test)
- [Deno 테스트 문서](https://docs.deno.com/runtime/manual/basics/testing/)
