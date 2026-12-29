---
sidebar_position: 10
id: "ko/frontend/netron/testing"
slug: "/ko/docs/frontend/netron/testing"
title: "테스트"
description: "TestNetronProvider, 통합 테스트 패턴, 결정적 픽스처."
locale: "ko"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# 테스트 {#testing}

`netron-react`는 실제 백엔드 없이도 컴포넌트를 구동하고 테스트할 수 있는 테스트 유틸리티(`@omnitron-dev/netron-react/test` 하위)를 제공합니다.

## `TestNetronProvider` {#testnetronprovider}

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'list',    response: [{ id: '1', email: 'a@b.c' }] },
      ],
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

실제 전송 계층 없이 동작합니다. `TestNetronProvider`는 `createTestClient`를 통해 테스트 클라이언트를 생성하며, `invoke` 호출은 `mocks` 배열에 의해 가로채어집니다. 각 훅(`useQuery`, `useMutation`, `useService`)은 실제 환경과 동일하게 동작합니다.

각 모의(mock) 항목은 `MockResponse` 형태인 `{ service, method, response?, error?, delay? }`입니다. 일치하는 호출이 거부(reject)되도록 하려면 `error`를, 지연 시간을 시뮬레이션하려면 `delay`를 지정하세요.

`TestNetronProvider` / `createTestClient`의 주요 유의사항:
- `client`를 생략하면 `TestNetronProvider`는 렌더링할 때마다 **새로운** `createTestClient(testConfig)`를 생성합니다. 테스트가 리렌더링될 때 쿼리 캐시 상태가 유지되어야 한다면 안정적인 `client` prop을 전달하세요.
- `mocks` 배열에 중복된 `service.method` 항목이 있으면 조회 맵(lookup map)에서 이전 항목을 덮어씁니다(순차적인 응답이 필요한 경우 커스텀 `client.invoke` 오버라이드를 사용하세요).
- `mock.delay`는 `AbortSignal`을 따르지 않으며, `createTestClient`는 `invoke`만 가로채고 `subscribe`는 가로채지 않습니다.

`@omnitron-dev/netron-react/test`는 또한 `createWrapper(client?, testConfig?)`(`renderHook` 래퍼), `createQueryKey(...parts)`(격리된 테스트 키를 위해 `'test'`를 앞에 붙여 `['test', ...parts]` 반환), 그리고 쿼리 상태 헬퍼인 `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)`를 내보냅니다.

## 커스텀 모의 응답 {#custom-mock-responses}

`mocks`의 각 항목은 하나의 `service.method`에 대해 **정적** `response`를 반환합니다. 인자에 따라 분기 처리하려면 클라이언트의 `invoke`(일반 메서드)를 오버라이드하세요. `createMockService`는 호출을 전달할 수 있는 비동기 메서드 구현 객체를 생성합니다:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const usersMock = createMockService<UserService>({
  getUser: async (id: string) => {
    if (id === 'missing') {
      throw new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' });
    }
    return { id, email: `${id}@example.com` };
  },
});

const client = createTestClient();
// Dispatch every call to the mock service object:
client.invoke = (async (_service, method, args) =>
  (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
) as typeof client.invoke;

render(
  <TestNetronProvider client={client}>
    <UserCard userId="missing" />
  </TestNetronProvider>
);
```

`createMockService(implementations)`는 비동기 메서드들로 구성된 일반 객체를 반환합니다. 프로바이더에 **자동으로 연결되지 않으므로**, 위와 같이 `invoke`를 통해 전달하세요(또는 호출 여부를 검증할 수 있도록 `vi.fn()` 구현을 전달할 수 있습니다).

## 모의 지연 시간 {#mock-latency}

```tsx
render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'orders', method: 'getOrder', response: order, delay: 100 },
      ],
    }}
  >
    <OrderCard orderId="1" />
  </TestNetronProvider>
);
```

개별 모의 항목의 `delay`(또는 `testConfig.defaultDelay`)를 사용하면 응답이 완료되기 전의 중간 로딩 상태를 검증할 수 있습니다.

## 멀티 백엔드 테스트 {#multi-backend-tests}

멀티 백엔드 앱의 경우 테스트 설정에서 모의 멀티 백엔드 클라이언트를 감싸는 `MultiBackendProvider`를 구성하세요. 테스트 유틸리티는 단일 클라이언트 경로에 초점을 맞추고 있으며, 멀티 백엔드 훅(`useBackendService` 등)은 사용자가 제공한 `<MultiBackendProvider>`로부터 데이터를 읽습니다.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

모의 클라이언트가 충족해야 하는 프로덕션 `MultiBackendProvider` API는 [멀티 백엔드](./multi-backend.md) 문서를 참고하세요.

## 테스트에서의 캐시 제어 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)`가 클라이언트를 생성합니다. `staleTime`이나 `cacheTime` 같은 쿼리 기본값은 `config.cache`가 아니라 `config.defaults` 아래에 전달하세요(`config.cache`는 `maxEntries`, `maxConcurrent`, `maxQueued` 같은 용량 제한을 설정합니다). `staleTime: 0`을 설정하면 마운트할 때마다 다시 페칭하므로 캐싱으로 인한 예기치 않은 동작 없이 "N회 페칭됨"을 검증할 때 유용합니다.

## 로딩 및 에러 상태 {#loading--error-states}

```tsx
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

it('shows skeleton while loading', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', response: user, delay: 100 }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  await screen.findByText('a@b.c');
  expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
});

it('shows error on failure', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND }),
        }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## 뮤테이션 검증 {#mutation-assertions}

뮤테이션이 올바른 인자와 함께 호출되었는지 검증하려면 클라이언트의 `invoke`를 스파이(spy)하세요. 프록시는 `invoke(service, method, args)`를 호출합니다:

```tsx
it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const client = createTestClient({
    mocks: [{ service: 'users', method: 'invite', response: { id: 'new', email: 'x@y.z' } }],
  });
  const invokeSpy = vi.spyOn(client, 'invoke');

  render(
    <TestNetronProvider client={client}>
      <InviteForm />
    </TestNetronProvider>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invokeSpy).toHaveBeenCalledWith('users', 'invite', ['x@y.z'], expect.anything());
  });
});
```

`useMutation`은 뮤테이션이 진행 중인 동안 `isLoading`을 노출합니다(그 외에도 `isSuccess` / `isError` / `data` 제공).

## Suspense 및 에러 경계 테스트 {#suspense--error-boundary-tests}

Suspense는 `useQuery`의 `suspense: true` 옵션으로 활성화되며, 훅이 진행 중인 페치(fetch)를 가장 가까운 `<Suspense>`로 던지고(throw) 에러는 가장 가까운 에러 경계(error boundary)로 전파합니다:

```tsx
it('falls back to error boundary on render error', () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', error: new Error('boom') }],
      }}
    >
      <ErrorBoundary fallback={() => <div>caught</div>}>
        <Suspense fallback={<div>loading</div>}>
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## 실제 백엔드 대상 통합 테스트 {#integration-tests-against-a-real-backend}

더 높은 신뢰도가 필요한 경우 실행 중인 Titan 개발 서버를 대상으로 테스트를 실행하세요:

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const realClient = new NetronReactClient({
  url:       process.env.TEST_API_URL ?? 'http://localhost:3001',
  transport: 'http',
});

beforeAll(async () => {
  await realClient.connect();
  // Seed test data via direct RPC
  await realClient.invoke('test-utils', 'reset', []);
});

afterAll(() => realClient.disconnect());

it('full flow', async () => {
  render(<NetronProvider client={realClient}><SignInForm /></NetronProvider>);
  // ...
});
```

omnitron 데몬의 `test` 스택과 함께 실행하세요:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 결정적 클록 {#deterministic-clock}

시간에 민감한 동작(`refetchInterval`, 재시도, 디바운스)을 테스트할 때 사용합니다:

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<TestNetronProvider client={client}><Polling /></TestNetronProvider>);

await vi.waitFor(() => expect(screen.getByText('initial')).toBeInTheDocument());

// Use Vitest's async timer advancement under fake timers — the package helper
// `advanceTimersAndFlush` awaits a real `setTimeout(resolve, 0)`, which stalls
// when `setTimeout` itself is faked.
await vi.advanceTimersByTimeAsync(30_000);

await vi.waitFor(() => expect(screen.getByText('refreshed')).toBeInTheDocument());

vi.useRealTimers();
```

`vi.useFakeTimers()`가 활성화된 상태에서는 `vi.advanceTimersByTimeAsync(ms)`를 사용하는 것이 좋습니다(레거시 `advanceTimersAndFlush(ms)` 및 `nextTick()` 헬퍼는 `setTimeout(..., 0)`을 대기하므로 `setTimeout`이 모킹된 경우 멈출 수 있습니다. 마찬가지로 `waitForQuery(timeout)`도 폴링 헬퍼가 아닌 고정 타이머 지연이므로 검증에는 Testing Library의 `waitFor` / `findBy*`를 사용하세요).

## 모범 사례 {#best-practices}

- **전역이 아닌 테스트 파일 단위로 모킹하세요.** 테스트 간에 모의 객체를 공유하면 실행 순서에 따른 의존성이 생깁니다.
- **`it` 블록 간에 공유하는 경우** `beforeEach`에서 **모의 상태를 초기화**(`vi.clearAllMocks()`)하세요.
- **호출 여부와 UI를 함께 검증하세요.** 모의 함수가 호출되었다는 사실만으로는 충분하지 않으며, 사용자에게 표시되는 결과가 중요합니다.
- **테스트의 예측 가능성을 위해** `staleTime: 0`을 사용하세요.
- **메서드별이 아닌 동작별로 하나의 테스트를 작성하세요.** "로딩 표시 후 데이터 표시"와 "실패 시 에러 표시"는 두 개의 개별 테스트로 작성합니다.
- **핵심 해피 패스에는 통합 테스트**를 사용하고, **엣지 케이스에는 모의 객체를 활용한 단위 테스트**를 사용하세요.

## 안티 패턴 {#anti-patterns}

- **`fetch`를 직접 모킹하기.** 클라이언트 로직을 우회하게 되므로 대신 `TestNetronProvider`를 사용하세요.
- **테스트 간에 오래된 모의 상태를 공유하기.** 상태가 누출되어 원인을 알 수 없는 실패가 발생합니다.
- **구현 세부 사항을 테스트하기.** "`cache.set`을 호출한다"는 검증은 깨지기 쉽지만, "업데이트된 값을 표시한다"는 검증은 견고합니다.
- **단위 테스트에서 실제 백엔드 사용하기.** 느리고 불안정하며 시드 데이터 구성이 어려우므로 통합 테스트 스위트에서만 사용하세요.

## 참고 {#see-also}

- [netron-react](./react.md) — 테스트 대상 훅
- [멀티 백엔드](./multi-backend.md) — `MultiBackendProvider`
- [캐싱](./caching.md) — 테스트용 `staleTime` 조정
