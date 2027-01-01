---
sidebar_position: 10
id: "tr/frontend/netron/testing"
slug: "/tr/docs/frontend/netron/testing"
title: "Test Etme"
description: "TestNetronProvider, entegrasyon kalıpları ve deterministik test düzenekleri."
locale: "tr"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Test Etme {#testing}

netron-react, gerçek bir backend olmadan bileşenleri çalıştırmanızı sağlayan test yardımcılarıyla (`@omnitron-dev/netron-react/test` altında) birlikte gelir.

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

Gerçek bir aktarım katmanı yoktur — `TestNetronProvider`, `invoke` çağrıları `mocks` dizisi tarafından yakalanan bir test istemcisi oluşturur (`createTestClient` aracılığıyla). Hook'lar birebir aynı şekilde davranır (`useQuery`, `useMutation`, `useService`).

Her bir mock girdisi bir `MockResponse` nesnesidir: `{ service, method, response?, error?, delay? }`. Eşleşen çağrının reddedilmesi için `error`, gecikmeyi simüle etmek için ise `delay` sağlayın.

Temel `TestNetronProvider` / `createTestClient` ayrıntıları:
- `client` belirtilmediğinde, `TestNetronProvider` her render işleminde **yeni** bir `createTestClient(testConfig)` oluşturur — testin yeniden render edildiği ve sorgu önbelleği durumunun korunmasının beklendiği durumlarda kararlı bir `client` prop'u geçirin.
- `mocks` içindeki yinelenen `service.method` girdileri, arama haritasındaki önceki girdilerin üzerine yazar (ardışık yanıtlar için özel bir `client.invoke` geçersiz kılması kullanın).
- `mock.delay`, `AbortSignal` değerini dikkate almaz ve `createTestClient` yalnızca `invoke` çağrılarını yakalar (`subscribe` çağrılarını değil; doğrudan `client.subscribe(event, handler, observer?)` için mock oluştururken olayları yayınlamadan önce `observer?.onStatus?.({ status: 'accepted', generation: 1 })` çağrısını yapın).

`@omnitron-dev/netron-react/test` ayrıca `createWrapper(client?, testConfig?)` (bir `renderHook` sarmalayıcısı), `createQueryKey(...parts)` (izole test anahtarları için başına `'test'` ekleyerek `['test', ...parts]` döndürür) ve sorgu durumu yardımcıları olan `expectLoading(result)`, `expectSuccess(result)` ile `expectError(result)` işlevlerini de dışa aktarır.

## Özel mock yanıtları {#custom-mock-responses}

`mocks` içindeki her girdi, tek bir `service.method` için **statik** bir `response` döndürür. Argümanlara göre dallanmak için istemcinin `invoke` metodunu geçersiz kılın — bu sıradan bir metottur. `createMockService`, yönlendirme yapabileceğiniz asenkron metot implementasyonlarından oluşan bir nesne oluşturur:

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

`createMockService(implementations)`, asenkron metotlardan oluşan düz bir nesne döndürür. Sağlayıcıya **otomatik olarak bağlanmaz** — yukarıdaki gibi `invoke` üzerinden ona yönlendirme yapın (veya çağrıları doğrulayabilmek için `vi.fn()` implementasyonları geçirin).

## Mock gecikmesi {#mock-latency}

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

Mock başına tanımlanan bir `delay` (veya `testConfig.defaultDelay`), yanıt sonuçlanmadan önceki ara yüklenme durumlarını doğrulamanızı sağlar.

## Çoklu backend testleri {#multi-backend-tests}

Çoklu backend uygulamaları için test kurulumunuzda bir mock çoklu backend istemcisi etrafında `MultiBackendProvider` oluşturun — test yardımcıları tek istemcili akışa odaklanır; çoklu backend hook'ları (`useBackendService`, …) sağladığınız herhangi bir `<MultiBackendProvider>` bileşeninden okuma yapar.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Mock istemcinin sağlaması gereken üretim `MultiBackendProvider` API'si için [Çoklu backend](./multi-backend.md) belgesine bakın.

## Testlerde önbellek kontrolü {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` istemciyi oluşturur; `staleTime` ve `cacheTime` gibi sorgu varsayılanlarını `config.defaults` altında geçirin (`maxEntries`, `maxConcurrent` ve `maxQueued` gibi kapasite sınırlarını yapılandıran `config.cache` altında değil). `staleTime: 0` ile her mount işleminde yeniden veri çekilir — bu da önbellekleme sürprizleri olmadan "N kez çekildi" doğrulamaları yapmak için kullanışlıdır.

## Yüklenme + hata durumları {#loading--error-states}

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

## Mutasyon doğrulamaları {#mutation-assertions}

Bir mutasyonun doğru argümanlarla tetiklendiğini doğrulamak için istemcinin `invoke` metodunu izleyin — proxy, `invoke(service, method, args)` çağrısını yapar:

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

`useMutation`, mutasyon devam ederken `isLoading` durumunu (ayrıca `isSuccess` / `isError` / `data` alanlarını) sunar.

## Suspense + hata sınırı testleri {#suspense--error-boundary-tests}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir — hook'un devam eden veri çekme işlemini en yakın `<Suspense>` bileşenine fırlatmasını ve hataları en yakın hata sınırına iletmesini sağlar:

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

## Gerçek bir backend'e karşı entegrasyon testleri {#integration-tests-against-a-real-backend}

Daha yüksek güvenilirlik için testleri çalışan bir Titan geliştirme sunucusuna yönlendirin:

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

omnitron daemon'ının `test` yığınıyla birlikte çalıştırın:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministik saat {#deterministic-clock}

Zamana duyarlı davranışlar için (`refetchInterval`, yeniden denemeler, debounce):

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

`vi.useFakeTimers()` etkinken `vi.advanceTimersByTimeAsync(ms)` kullanmayı tercih edin (eski `advanceTimersAndFlush(ms)` ve `nextTick()` yardımcıları `setTimeout(..., 0)` çağrısını bekler ve `setTimeout` mock'landığında takılır; benzer şekilde `waitForQuery(timeout)` da bir yoklama yardımcısı değil sabit bir zamanlayıcı gecikmesidir, bu nedenle doğrulamalar için Testing Library'nin `waitFor` / `findBy*` yöntemlerini kullanın).

## En iyi uygulamalar {#best-practices}

- **Mock'ları global olarak değil, test dosyası başına tanımlayın.** Mock'ları testler arasında paylaşmak sıra bağımlılıklarına yol açar.
- Mock'ları `it` blokları arasında paylaşıyorsanız `beforeEach` içinde **mock'ları sıfırlayın** (`vi.clearAllMocks()`).
- **Çağrıları + kullanıcı arayüzünü doğrulayın.** Mock'un çağrılması tek başına kanıt değildir; asıl önemli olan kullanıcının gördüğü sonuçtur.
- Öngörülebilirlik için testlerde **`staleTime: 0`** kullanın.
- **Metot başına değil, davranış başına bir test yazın.** "Önce yüklenme durumunu, sonra veriyi gösterir" + "hata durumunda hata gösterir" iki ayrı testtir.
- Kritik ana akış için **entegrasyon testleri**, uç durumlar için ise mock'lu birim testleri kullanın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Doğrudan `fetch` çağrısını mock'lamak.** İstemci mantığını atlar; bunun yerine `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan bayat mock'lar.** Durum sızıntısına ve nedeni belirsiz hatalara yol açar.
- **Implementasyon ayrıntılarını test etmek.** "`cache.set` çağrılır" ifadesi kırılgandır; "güncellenmiş değeri gösterir" ifadesi ise sağlamdır.
- **Birim testlerinde gerçek backend kullanmak.** Yavaş, kararsız ve test verisi hazırlaması zordur — bunu entegrasyon test paketine ayırın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — test edilen hook'lar
- [Çoklu backend](./multi-backend.md) — `MultiBackendProvider`
- [Önbellekleme](./caching.md) — testler için `staleTime` ayarları
