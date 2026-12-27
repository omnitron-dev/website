---
sidebar_position: 10
id: "ko/frontend/netron/testing"
slug: "/ko/docs/frontend/netron/testing"
title: "테스트"
description: "TestNetronProvider, 통합 패턴, 결정론적 픽스처."
locale: "ko"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# 테스트 {#testing}

netron-react는 실제 백엔드 없이도 컴포넌트를 테스트할 수 있는
테스트 유틸리티(`@omnitron-dev/netron-react/test`)를 제공합니다.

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

실제 전송 계층 없이 `TestNetronProvider`가 (`createTestClient`를 통해)
테스트 클라이언트를 생성하며, `invoke` 호출은 `mocks` 배열에 의해
가로채어집니다. 각 훅(`useQuery`, `useMutation`, `useService`)은
동일하게 동작합니다.

각 목(mock) 항목은 `MockResponse`입니다: `{ service, method, response?,
error?, delay? }`. 일치하는 호출이 거부(reject)되도록 하려면 `error`를
제공하고, 지연 시간을 시뮬레이션하려면 `delay`를 지정하세요.

## 커스텀 목 응답 {#custom-mock-responses}

`mocks`의 각 항목은 하나의 `service.method`에 대해 **정적인** `response`를
반환합니다. 인자에 따라 분기하려면 클라이언트의 `invoke`를 재정의하세요.
`invoke`는 일반 메서드입니다. `createMockService`는 호출을 디스패치할 수 있는
비동기 메서드 구현 객체를 생성합니다:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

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

`createMockService(implementations)`는 비동기 메서드로 이루어진
일반 객체를 반환합니다. 프로바이더에 **자동으로 연결되지는 않으므로**,
위와 같이 `invoke`를 통해 디스패치하거나(또는 호출을 검증할 수 있도록
`vi.fn()` 구현을 전달하여) 사용하세요.

## 목 지연 시간 {#mock-latency}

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

목별 `delay`(또는 `testConfig.defaultDelay`)를 사용하면 응답이 완료되기 전의
중간 로딩 상태를 검증할 수 있습니다.

## 멀티 백엔드 테스트 {#multi-backend-tests}

멀티 백엔드 앱의 경우 테스트 설정에서 목 멀티 백엔드 클라이언트를 감싸는
`MultiBackendProvider`를 구성하세요. 테스트 유틸리티는 단일 클라이언트 경로에
초점을 맞추며, 멀티 백엔드 훅(`useBackendService`, …)은 전달된
`<MultiBackendProvider>`로부터 값을 읽어 옵니다.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

목 클라이언트가 충족해야 하는 프로덕션 `MultiBackendProvider` API는
[멀티 백엔드](./multi-backend.md) 문서를 참고하세요.

## 테스트에서의 캐시 제어 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)`가 클라이언트를 생성하며, `config`를 통해
캐시 설정을 조정할 수 있습니다. `staleTime: 0`을 설정하면 마운트할 때마다
다시 패치하므로 캐싱으로 인한 예기치 않은 동작 없이 "N번 패치됨"을
검증할 때 유용합니다.

## 로딩 및 오류 상태 {#loading--error-states}

```tsx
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

뮤테이션이 올바른 인자와 함께 호출되었는지 검증하려면 클라이언트의
`invoke`를 스파이로 감시하세요. 프록시는 `invoke(service, method, args)`를
호출합니다:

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

`useMutation`은 뮤테이션이 진행 중일 때 `isLoading`을 노출합니다
(그 외 `isSuccess` / `isError` / `data`도 함께 제공합니다).

## Suspense 및 오류 경계 테스트 {#suspense--error-boundary-tests}

Suspense는 `useQuery`의 `suspense: true` 옵션으로 동작하며, 진행 중인
패치를 가장 가까운 `<Suspense>`로 던지고, 오류는 가장 가까운
오류 경계로 전파합니다:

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
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## 실제 백엔드를 대상으로 한 통합 테스트 {#integration-tests-against-a-real-backend}

더 높은 신뢰도가 필요하다면 실행 중인 Titan 개발 서버를 가리키도록
테스트를 구성하세요:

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

omnitron 데몬의 `test` 스택과 함께 실행합니다:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 결정론적 클록 {#deterministic-clock}

시간에 민감한 동작(`refetchInterval`, 재시도, 디바운스)을 테스트할 때는
다음과 같이 사용합니다:

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, advanceTimersAndFlush }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<NetronProvider client={client}><Polling /></NetronProvider>);

await screen.findByText('initial');

await advanceTimersAndFlush(30_000);    // trigger refetch interval + flush microtasks

await screen.findByText('refreshed');

vi.useRealTimers();
```

`advanceTimersAndFlush(ms)`는 vitest 가짜 타이머를 진행시키고
대기 중인 마이크로태스크를 플러시합니다. `nextTick()`은 단일 틱을
대기합니다.

## 모범 사례 {#best-practices}

- **전역이 아닌 테스트 파일별로 목을 정의하세요.** 테스트 간에 목을
  공유하면 실행 순서에 따른 의존성이 발생합니다.
- `it` 블록 간에 목을 공유하는 경우 `beforeEach`에서 **목을 초기화**(`vi.clearAllMocks()`)하세요.
- **호출 여부와 UI를 함께 검증하세요.** 목이 호출되었다는 사실만으로는
  충분하지 않으며, 사용자에게 표시되는 결과가 실제 증명입니다.
- 예측 가능한 동작을 위해 테스트에서는 **`staleTime: 0`**을 사용하세요.
- 메서드 단위가 아니라 **동작 단위로 하나의 테스트**를 작성하세요.
  "로딩을 표시한 뒤 데이터를 표시함"과 "실패 시 오류를 표시함"은 서로 다른 두 개의 테스트입니다.
- 핵심 정상 경로에는 **통합 테스트**를, 엣지 케이스에는 목을 활용한
  단위 테스트를 사용하세요.

## 안티패턴 {#anti-patterns}

- **`fetch`를 직접 모킹하는 것.** 클라이언트 로직을 우회하게 되므로
  `TestNetronProvider`를 사용하세요.
- **테스트 간에 오래된 목 상태를 공유하는 것.** 상태가 누수되어
  원인을 알기 어려운 실패를 유발합니다.
- **구현 세부 사항을 테스트하는 것.** "`cache.set`을 호출한다"는 검증은
  깨지기 쉽지만, "업데이트된 값을 표시한다"는 검증은 견고합니다.
- **단위 테스트에서 실제 백엔드를 사용하는 것.** 느리고 불안정하며 시드
  데이터 구성이 어려우므로 통합 테스트 스위트에서만 사용하세요.

## 참고 {#see-also}

- [netron-react](./react.md) — 테스트 대상 훅
- [멀티 백엔드](./multi-backend.md) — `MultiBackendProvider`
- [캐싱](./caching.md) — 테스트를 위한 `staleTime` 조정
