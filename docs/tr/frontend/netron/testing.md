---
sidebar_position: 10
id: "tr/frontend/netron/testing"
slug: "/tr/docs/frontend/netron/testing"
title: "Test Etme"
description: "TestNetronProvider, entegrasyon kalıpları ve deterministik fikstürler."
locale: "tr"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Test Etme {#testing}

`netron-react`, gerçek bir backend olmadan bileşenleri çalıştırmanızı sağlayan test yardımcılarını (`@omnitron-dev/netron-react/test` altında) birlikte sunar.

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

Gerçek bir aktarım katmanı yoktur — `TestNetronProvider`, `invoke` çağrıları `mocks` dizisi tarafından yakalanan bir test istemcisi (`createTestClient` aracılığıyla) oluşturur. Hook'lar birebir aynı şekilde davranır (`useQuery`, `useMutation`, `useService`).

Her mock girdisi bir `MockResponse` nesnesidir: `{ service, method, response?, error?, delay? }`. Eşleşen çağrının hata vererek reddedilmesi (reject) için `error`, gecikme simülasyonu için ise `delay` sağlayın.

## Özel mock yanıtları {#custom-mock-responses}

`mocks` içindeki her girdi, tek bir `service.method` için **statik** bir `response` döndürür. Argümanlara göre dallanma yapmak için istemcinin `invoke` metodunu geçersiz kılın — bu sıradan bir metottur. `createMockService`, yönlendirme yapabileceğiniz asenkron metot implementasyonlarından oluşan bir nesne oluşturur:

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

`createMockService(implementations)`, asenkron metotlardan oluşan düz bir nesne döndürür. Sağlayıcıya otomatik olarak **bağlanmaz** — yukarıdaki gibi `invoke` üzerinden ona yönlendirin (veya çağrıları doğrulayabilmek için `vi.fn()` implementasyonları geçin).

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

Mock başına tanımlanan `delay` (veya `testConfig.defaultDelay`), yanıt sonuçlanmadan önce ara yükleme (loading) durumlarını doğrulamanıza olanak tanır.

## Çoklu backend testleri {#multi-backend-tests}

Çoklu backend uygulamaları için test kurulumunuzda bir mock çoklu backend istemcisi etrafında `MultiBackendProvider` oluşturun — test yardımcıları tek istemci yoluna odaklanır; çoklu backend hook'ları (`useBackendService`, …) sağladığınız `<MultiBackendProvider>` bileşeninden okuma yapar.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Mock istemcinin karşılaması gereken prodüksiyon `MultiBackendProvider` API'si için [Çoklu backend](./multi-backend.md) sayfasına bakın.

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

`createTestClient(config?)` istemciyi oluşturur; `staleTime` ve `cacheTime` gibi sorgu varsayılanlarını `config.defaults` altında geçin (`maxEntries`, `maxConcurrent` ve `maxQueued` gibi kapasite sınırlarını yapılandıran `config.cache` altında değil). `staleTime: 0` ile her mount işleminde veri yeniden getirilir — önbellek sürprizleri olmadan "N kez getirildi" doğrulamaları yapmak için kullanışlıdır.

## Yükleme + hata durumları {#loading--error-states}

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

Bir mutasyonun doğru argümanlarla tetiklendiğini doğrulamak için istemcinin `invoke` metodunu izleyin (spy) — proxy, `invoke(service, method, args)` çağrısı yapar:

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

`useMutation`, mutasyon sürerken `isLoading` (ve ayrıca `isSuccess` / `isError` / `data`) alanlarını sunar.

## Suspense + hata sınırı testleri {#suspense--error-boundary-tests}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir — hook'un devam eden getirme işlemini en yakın `<Suspense>` bileşenine fırlatmasını sağlar ve hataları en yakın hata sınırına (error boundary) iletir:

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

omnitron arka plan servisinin (daemon) `test` yığınıyla birlikte çalıştırın:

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

`vi.useFakeTimers()` etkinken `vi.advanceTimersByTimeAsync(ms)` kullanmayı tercih edin (eski `advanceTimersAndFlush(ms)` ve `nextTick()` yardımcıları `setTimeout(..., 0)` bekler ve `setTimeout` mock'landığında takılır; benzer şekilde, `waitForQuery(timeout)` bir yoklama (polling) yardımcısı değil sabit bir zamanlayıcı gecikmesidir, bu yüzden doğrulamalar için Testing Library'nin `waitFor` / `findBy*` işlevlerini kullanın).

## En iyi pratikler {#best-practices}

- **Mock'ları global olarak değil, test dosyası başına tanımlayın.** Mock'ları testler arasında paylaşmak sıraya bağlı bağımlılıklara yol açar.
- `it` blokları arasında paylaşıyorsanız `beforeEach` içinde **mock'ları sıfırlayın** (`vi.clearAllMocks()`).
- **Çağrıları + arayüzü doğrulayın.** Mock'un çağrılması tek başına kanıt değildir; asıl kanıt kullanıcıya görünen sonuçtur.
- Öngörülebilirlik için testlerde **`staleTime: 0`** kullanın.
- Metot başına değil, **davranış başına bir test** yazın. "Yükleniyor gösterir, ardından veriyi gösterir" + "hata durumunda hatayı gösterir" iki ayrı testtir.
- Kritik normal akışlar (happy path) için **entegrasyon testleri**; uç durumlar (edge cases) için mock'lu birim testleri kullanın.

## Anti-kalıplar {#anti-patterns}

- **Doğrudan `fetch`'i mock'lamak.** İstemci mantığını atlar; `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan bayat (stale) mock'lar.** Durum sızıntısına ve gizemli hatalara neden olur.
- **İmplementasyon detaylarını test etmek.** "`cache.set`'i çağırır" kırılgandır; "güncellenmiş değeri gösterir" sağlamdır.
- **Birim testlerinde gerçek backend kullanmak.** Yavaştır, kararsızdır ve veri hazırlaması zordur — bunu entegrasyon test paketine ayırın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — test edilen hook'lar
- [Çoklu backend](./multi-backend.md) — `MultiBackendProvider`
- [Önbellekleme](./caching.md) — testler için `staleTime` ayarı
