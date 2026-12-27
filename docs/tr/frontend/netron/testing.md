---
sidebar_position: 10
id: "tr/frontend/netron/testing"
slug: "/tr/docs/frontend/netron/testing"
title: "Test Etme"
description: "TestNetronProvider, entegrasyon kalıpları ve deterministik fikstürler."
locale: "tr"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Test Etme {#testing}

netron-react, gerçek bir arka uç olmadan bileşenleri sürmenize olanak tanıyan test araçlarıyla (`@omnitron-dev/netron-react/test` altında) birlikte gelir.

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

Gerçek bir aktarım katmanı yoktur — `TestNetronProvider`, `invoke` çağrısı `mocks` dizisi tarafından yakalanan bir test istemcisi (`createTestClient` aracılığıyla) oluşturur. Hook'lar birebir aynı şekilde davranır (`useQuery`, `useMutation`, `useService`).

Her mock girdisi bir `MockResponse` nesnesidir: `{ service, method, response?, error?, delay? }`. Eşleşen çağrının reddedilmesini (reject) sağlamak için `error`, gecikme simülasyonu yapmak için ise `delay` belirtin.

## Özel mock yanıtları {#custom-mock-responses}

`mocks` içindeki her girdi, tek bir `service.method` için **statik** bir `response` döndürür. Argümanlara göre dallanma yapmak için istemcinin `invoke` metodunu geçersiz kılın — bu düz bir metottur. `createMockService`, yönlendirme yapabileceğiniz eşzamansız metot uygulamalarından oluşan bir nesne oluşturur:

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

`createMockService(implementations)` eşzamansız metotlardan oluşan düz bir nesne döndürür. Sağlayıcıya otomatik olarak **bağlanmaz** — yukarıdaki gibi `invoke` üzerinden ona yönlendirme yapın (veya çağrıları doğrulayabilmek için `vi.fn()` uygulamaları geçin).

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

Mock başına bir `delay` (veya `testConfig.defaultDelay`), yanıt sonuçlanmadan önceki ara yükleme durumlarını doğrulamanızı sağlar.

## Çoklu arka uç testleri {#multi-backend-tests}

Çoklu arka uç uygulamaları için test kurulumunuzda sahte (mock) bir çoklu arka uç istemcisi etrafında bir `MultiBackendProvider` oluşturun — test araçları tek istemcili yola odaklanır; çoklu arka uç hook'ları (`useBackendService`, …) sağladığınız `<MultiBackendProvider>` üzerinden okuma yapar.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Mock istemcinin karşılaması gereken üretim `MultiBackendProvider` API'si için [Çoklu arka uç](./multi-backend.md) sayfasına bakın.

## Testlerde önbellek kontrolü {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` istemciyi oluşturur; önbellek ayarlarını `config` üzerinden iletin. `staleTime: 0` ile her mount işleminde yeniden veri çekilir — bu da önbellekleme sürprizleri olmadan "N kez veri çekildi" doğrulamaları yapmak için kullanışlıdır.

## Yükleme + hata durumları {#loading--error-states}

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

## Mutasyon doğrulamaları {#mutation-assertions}

Bir mutasyonun doğru argümanlarla tetiklendiğini doğrulamak için istemcinin `invoke` metodunu spy ile izleyin — proxy `invoke(service, method, args)` çağrısı yapar:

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

`useMutation`, mutasyon devam ederken `isLoading` değerini (artı `isSuccess` / `isError` / `data` alanlarını) sunar.

## Suspense + hata sınırı testleri {#suspense--error-boundary-tests}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir — hook'un devam eden veri çekme işlemini en yakın `<Suspense>` bileşenine fırlatmasını ve hataları en yakın hata sınırına (error boundary) iletmesini sağlar:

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

## Gerçek bir arka uca karşı entegrasyon testleri {#integration-tests-against-a-real-backend}

Daha yüksek güven için testleri çalışan bir Titan geliştirme sunucusuna yönlendirin:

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

omnitron daemon'unun `test` yığınıyla birlikte çalıştırın:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministik saat {#deterministic-clock}

Zamana duyarlı davranışlar (`refetchInterval`, yeniden denemeler, debounce) için:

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

`advanceTimersAndFlush(ms)` vitest sahte zamanlayıcılarını ilerletir ve bekleyen mikro görevleri (microtasks) boşaltır; `nextTick()` ise tek bir tick bekler.

## En iyi uygulamalar {#best-practices}

- Global olarak değil, **test dosyası başına mock tanımlayın**. Mock'ları testler arasında paylaşmak sıraya bağlı bağımlılıklara yol açar.
- `it` blokları arasında paylaşım yapıyorsanız `beforeEach` içinde **mock'ları sıfırlayın** (`vi.clearAllMocks()`).
- **Çağrıları + kullanıcı arayüzünü doğrulayın**. Mock'un çağrılması tek başına kanıt değildir; asıl kanıt kullanıcının gördüğü sonuçtur.
- Öngörülebilirlik için testlerde **`staleTime: 0`** kullanın.
- Metot başına değil, **davranış başına bir test** yazın. "Önce yüklemeyi, sonra veriyi gösterir" + "hata durumunda hatayı gösterir" iki ayrı testtir.
- Kritik sorunsuz akışlar (happy path) için **entegrasyon testleri**; uç durumlar (edge cases) için mock'lu birim testleri kullanın.

## Anti-kalıplar {#anti-patterns}

- **Doğrudan `fetch` mock'lamak.** İstemci mantığını baypas eder; bunun yerine `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan bayat mock'lar.** Durum sızıntısına ve gizemli başarısızlıklara neden olur.
- **Uygulama detaylarını test etmek.** "`cache.set` çağrılır" kırılgandır; "güncellenmiş değeri gösterir" sağlamdır.
- **Birim testlerinde gerçek arka uç kullanmak.** Yavaş, kararsız ve başlangıç verisi hazırlaması zordur — bunu entegrasyon test paketine ayırın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — test edilen hook'lar
- [Çoklu arka uç](./multi-backend.md) — `MultiBackendProvider`
- [Önbellekleme](./caching.md) — testler için `staleTime` ayarı
